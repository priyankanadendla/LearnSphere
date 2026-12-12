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
  assert.equal(report.validRecords, 2);
  assert.equal(report.invalidRecords, 2);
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
