'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { profileDataQuality } = require('../lib/data-quality');

const cleanData = {
  courses: [
    { id: 'c1', title: 'Java', category: 'Programming', instructor: 'A Rao', level: 'Beginner', status: 'Active' }
  ],
  students: [
    { id: 's1', name: 'Aarav', email: 'aarav@example.com', course: 'Java', status: 'Active' }
  ],
  assessments: [
    { id: 'a1', title: 'Java Quiz', course: 'Java', dueDate: '2026-12-20', totalMarks: 50 }
  ]
};

test('reports a complete dataset with no issues and full quality score', () => {
  const report = profileDataQuality(cleanData);
  assert.equal(report.totalRecords, 3);
  assert.equal(report.validRecords, 3);
  assert.equal(report.invalidRecords, 0);
  assert.equal(report.overallScore, 100);
  assert.equal(report.issueCount, 0);
  assert.equal(report.collectionSummaries.students.completeness.email, 100);
});

test('returns null quality score for empty collections', () => {
  const report = profileDataQuality({ courses: [], students: [], assessments: [] });
  assert.equal(report.totalRecords, 0);
  assert.equal(report.overallScore, null);
  assert.equal(report.validRecords, 0);
});

test('identifies missing collections and invalid record shapes', () => {
  const report = profileDataQuality({
    courses: [null, 'not-an-object'],
    students: [],
    assessments: []
  });
  assert.equal(report.totalRecords, 2);
  assert.equal(report.invalidRecords, 2);
  assert.ok(report.issues.some(issue => issue.code === 'INVALID_RECORD'));
  assert.ok(report.recommendations.some(item => item.includes('non-object')));
});

test('finds invalid fields and reports per-field completeness', () => {
  const report = profileDataQuality({
    ...cleanData,
    students: [
      { id: 's1', name: 'Aarav', email: 'bad-email', course: 'Java', status: 'Active' },
      { id: 's2', name: '', email: 'diya@example.com', course: 'Java', status: 'Active' }
    ]
  });
  assert.equal(report.collectionSummaries.students.completeness.name, 50);
  assert.equal(report.collectionSummaries.students.completeness.email, 100);
  assert.ok(report.issues.filter(issue => issue.collection === 'students')
    .every(issue => issue.code === 'FIELD_INVALID'));
  assert.equal(report.collectionSummaries.students.invalidRecordCount, 2);
});

test('detects duplicate record identifiers and natural keys', () => {
  const report = profileDataQuality({
    ...cleanData,
    students: [
      cleanData.students[0],
      { ...cleanData.students[0], id: 's2', name: 'Aarav duplicate' }
    ]
  });
  assert.equal(report.duplicateCount, 1);
  assert.ok(report.issues.some(issue => issue.code === 'DUPLICATE_NATURAL_KEY'));
  assert.equal(report.validRecords, 3);
  assert.equal(report.invalidRecords, 1);
});

test('detects duplicate course IDs independently from natural keys', () => {
  const report = profileDataQuality({
    ...cleanData,
    courses: [
      cleanData.courses[0],
      { ...cleanData.courses[0], title: 'Python' }
    ]
  });
  assert.ok(report.issues.some(issue => issue.code === 'DUPLICATE_ID'));
  assert.equal(report.duplicateCount, 1);
});

test('detects orphan course references in learners and assessments', () => {
  const report = profileDataQuality({
    ...cleanData,
    students: [{ ...cleanData.students[0], course: 'Missing Course' }],
    assessments: [{ ...cleanData.assessments[0], course: 'Missing Course' }]
  });
  assert.equal(report.orphanCount, 2);
  assert.equal(report.invalidRecords, 2);
  assert.ok(report.recommendations.some(item => item.includes('referenced course')));
});

test('does not double-count records that already have field errors', () => {
  const report = profileDataQuality({
    ...cleanData,
    students: [{
      id: 's1', name: '', email: 'bad-email', course: 'Missing Course', status: 'Active'
    }]
  });
  assert.equal(report.totalRecords, 3);
  assert.equal(report.invalidRecords, 1);
  assert.equal(report.collectionSummaries.students.invalidRecordCount, 1);
});

test('caps issue output without changing record totals', () => {
  const report = profileDataQuality({
    ...cleanData,
    students: Array.from({ length: 10 }, (_, index) => ({
      id: 's' + index, name: '', email: 'bad', course: '', status: 'Active'
    }))
  }, { maxIssues: 3 });
  assert.equal(report.issues.length, 3);
  assert.equal(report.issuesTruncated, true);
  assert.equal(report.totalRecords, 12);
  assert.ok(report.invalidRecords >= 10);
});

test('rejects invalid inputs and issue limits', () => {
  assert.throws(() => profileDataQuality([]), /data must be an object/);
  assert.throws(() => profileDataQuality(cleanData, { maxIssues: 0 }), /maxIssues/);
});

test('does not mutate source collections or records', () => {
  const source = structuredClone(cleanData);
  profileDataQuality(source);
  assert.deepEqual(source, cleanData);
});

test('compares quality snapshots and identifies an overall improvement', () => {
  const { compareDataQualityReports } = require('../lib/data-quality');
  const previous = {
    totalRecords: 10, invalidRecords: 3, issueCount: 5, overallScore: 70,
    collectionSummaries: {
      students: {
        recordCount: 5, validRecordCount: 3, invalidRecordCount: 2,
        completeness: { name: 80, email: 60 }
      }
    }
  };
  const current = {
    totalRecords: 10, invalidRecords: 1, issueCount: 2, overallScore: 90,
    collectionSummaries: {
      students: {
        recordCount: 5, validRecordCount: 4, invalidRecordCount: 1,
        completeness: { name: 100, email: 80 }
      }
    }
  };
  const result = compareDataQualityReports(previous, current);
  assert.equal(result.direction, 'IMPROVED');
  assert.equal(result.scoreDelta, 20);
  assert.equal(result.invalidRecordDelta, -2);
  assert.equal(result.collections.students.completeness.email.delta, 20);
  assert.equal(result.regressions.length, 0);
});

test('compares quality snapshots and identifies regressions by collection', () => {
  const { compareDataQualityReports } = require('../lib/data-quality');
  const previous = {
    totalRecords: 10, invalidRecords: 1, issueCount: 1, overallScore: 90,
    collectionSummaries: {
      courses: { recordCount: 5, validRecordCount: 5, invalidRecordCount: 0, completeness: { title: 100 } }
    }
  };
  const current = {
    totalRecords: 10, invalidRecords: 3, issueCount: 4, overallScore: 70,
    collectionSummaries: {
      courses: { recordCount: 5, validRecordCount: 3, invalidRecordCount: 2, completeness: { title: 60 } }
    }
  };
  const result = compareDataQualityReports(previous, current);
  assert.equal(result.direction, 'REGRESSED');
  assert.equal(result.scoreDelta, -20);
  assert.ok(result.regressions.some(item => item.metric === 'invalidRecordCount'));
  assert.ok(result.regressions.some(item => item.metric === 'completeness'));
});

test('reports mixed changes and handles new collections without prior snapshots', () => {
  const { compareDataQualityReports } = require('../lib/data-quality');
  const result = compareDataQualityReports({
    totalRecords: 5, invalidRecords: 2, issueCount: 2, overallScore: 60,
    collectionSummaries: {
      courses: { recordCount: 5, validRecordCount: 3, invalidRecordCount: 2, completeness: { title: 80 } }
    }
  }, {
    totalRecords: 6, invalidRecords: 2, issueCount: 2, overallScore: 66.67,
    collectionSummaries: {
      courses: { recordCount: 5, validRecordCount: 4, invalidRecordCount: 1, completeness: { title: 100 } },
      students: { recordCount: 1, validRecordCount: 0, invalidRecordCount: 1, completeness: { email: 0 } }
    }
  });
  assert.equal(result.direction, 'MIXED');
  assert.equal(result.collections.students.recordCountDelta, 1);
});

test('returns unchanged when snapshots have identical quality metrics', () => {
  const { compareDataQualityReports } = require('../lib/data-quality');
  const report = {
    totalRecords: 0, invalidRecords: 0, issueCount: 0, overallScore: null,
    collectionSummaries: {}
  };
  const result = compareDataQualityReports(report, report);
  assert.equal(result.direction, 'UNCHANGED');
  assert.equal(result.scoreDelta, null);
});

test('rejects malformed quality report inputs', () => {
  const { compareDataQualityReports } = require('../lib/data-quality');
  assert.throws(() => compareDataQualityReports(null, {}), /valid data quality report/);
  assert.throws(() => compareDataQualityReports({
    totalRecords: 1, invalidRecords: 0, collectionSummaries: {}
  }, {
    totalRecords: 1, invalidRecords: 0, collectionSummaries: {}
  }), /valid data quality report/);
});
