'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeScheme, normalizeSubmissions, calculateLearnerGrade, calculateGradebook
} = require('../lib/gradebook-engine');

function scheme(overrides = {}) {
  return {
    categories: [
      { id: 'work', name: 'Coursework', weight: 40 },
      { id: 'exam', name: 'Final exam', weight: 60 }
    ],
    assignments: [
      { id: 'work-1', categoryId: 'work', pointsPossible: 100 },
      { id: 'work-2', categoryId: 'work', pointsPossible: 100 },
      { id: 'final', categoryId: 'exam', pointsPossible: 100 }
    ],
    ...overrides
  };
}

test('normalizes valid weighted grading schemes', () => {
  const normalized = normalizeScheme(scheme());
  assert.equal(normalized.categories.length, 2);
  assert.equal(normalized.assignments.length, 3);
  assert.equal(normalized.missingPolicy, 'zero');
});

test('rejects invalid weights, duplicate identifiers, and unknown categories', () => {
  assert.throws(() => normalizeScheme(scheme({
    categories: [{ id: 'work', weight: 40 }, { id: 'exam', weight: 50 }]
  })), /total 100/);
  assert.throws(() => normalizeScheme(scheme({
    categories: [{ id: 'work', weight: 40 }, { id: 'work', weight: 60 }]
  })), /unique/);
  assert.throws(() => normalizeScheme(scheme({
    assignments: [{ id: 'bad', categoryId: 'unknown', pointsPossible: 10 }]
  })), /unknown category/);
});

test('calculates category percentages and weighted final grades', () => {
  const result = calculateGradebook(scheme(), [
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 80 },
    { learnerId: 'l1', assignmentId: 'work-2', pointsEarned: 100 },
    { learnerId: 'l1', assignmentId: 'final', pointsEarned: 90 }
  ]);
  const learner = result.learners[0];
  assert.equal(learner.categories[0].percentage, 90);
  assert.equal(learner.categories[1].percentage, 90);
  assert.equal(learner.computedPercentage, 90);
  assert.equal(learner.letterGrade, 'A');
});

test('drops the lowest assignment in a configured category', () => {
  const result = calculateGradebook(scheme({ dropLowest: { work: 1 } }), [
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 20 },
    { learnerId: 'l1', assignmentId: 'work-2', pointsEarned: 80 },
    { learnerId: 'l1', assignmentId: 'final', pointsEarned: 90 }
  ]);
  assert.deepEqual(result.learners[0].categories[0].assignmentsDropped, ['work-1']);
  assert.equal(result.learners[0].categories[0].percentage, 80);
  assert.equal(result.learners[0].finalPercentage, 86);
});

test('missing policies support zero, exclude, and incomplete outcomes', () => {
  const input = [
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 100 },
    { learnerId: 'l1', assignmentId: 'work-2', pointsEarned: 100 }
  ];
  const zero = calculateGradebook(scheme(), input);
  const exclude = calculateGradebook(scheme({ missingPolicy: 'exclude' }), input);
  const incomplete = calculateGradebook(scheme({ missingPolicy: 'incomplete' }), input);
  assert.equal(zero.learners[0].finalPercentage, 40);
  assert.equal(exclude.learners[0].finalPercentage, 100);
  assert.equal(incomplete.learners[0].status, 'INCOMPLETE');
  assert.equal(incomplete.learners[0].finalPercentage, null);
});

test('excused work is excluded from the category denominator', () => {
  const result = calculateGradebook(scheme(), [
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 100 },
    { learnerId: 'l1', assignmentId: 'work-2', status: 'excused' },
    { learnerId: 'l1', assignmentId: 'final', pointsEarned: 100 }
  ]);
  assert.equal(result.learners[0].categories[0].percentage, 100);
  assert.equal(result.learners[0].categories[0].assignmentsCounted, 1);
});

test('late penalties reduce earned points before category aggregation', () => {
  const result = calculateGradebook(scheme(), [
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 100, latePenaltyPercentage: 20 },
    { learnerId: 'l1', assignmentId: 'work-2', pointsEarned: 100 },
    { learnerId: 'l1', assignmentId: 'final', pointsEarned: 100 }
  ]);
  assert.equal(result.learners[0].categories[0].pointsEarned, 180);
  assert.equal(result.learners[0].categories[0].percentage, 90);
});

test('extra-credit assignments can exceed their normal maximum', () => {
  const extra = scheme({
    categories: [{ id: 'work', weight: 100 }],
    assignments: [{ id: 'bonus', categoryId: 'work', pointsPossible: 100, extraCredit: true }]
  });
  const result = calculateGradebook(extra, [
    { learnerId: 'l1', assignmentId: 'bonus', pointsEarned: 110 }
  ]);
  assert.equal(result.learners[0].finalPercentage, 110);
  assert.equal(result.learners[0].letterGrade, 'A');
});

test('empty categories are normalized across categories with graded work', () => {
  const result = calculateGradebook(scheme({ missingPolicy: 'exclude' }), [
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 75 },
    { learnerId: 'l1', assignmentId: 'work-2', status: 'excused' }
  ]);
  assert.equal(result.learners[0].finalPercentage, 75);
});

test('grade overrides require a reason and preserve the computed result', () => {
  const input = [
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 50 },
    { learnerId: 'l1', assignmentId: 'work-2', pointsEarned: 50 },
    { learnerId: 'l1', assignmentId: 'final', pointsEarned: 50 }
  ];
  const result = calculateGradebook(scheme(), input, {
    gradeOverrides: { l1: { percentage: 85, reason: 'Approved appeal' } }
  });
  assert.equal(result.learners[0].computedPercentage, 50);
  assert.equal(result.learners[0].finalPercentage, 85);
  assert.equal(result.learners[0].overridden, true);
  assert.throws(() => calculateGradebook(scheme(), input, {
    gradeOverrides: { l1: { percentage: 85 } }
  }), /requires a reason/);
});

test('gradebook summary reports median, pass rate, and grade distribution', () => {
  const result = calculateGradebook(scheme(), [
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 90 },
    { learnerId: 'l1', assignmentId: 'work-2', pointsEarned: 90 },
    { learnerId: 'l1', assignmentId: 'final', pointsEarned: 90 },
    { learnerId: 'l2', assignmentId: 'work-1', pointsEarned: 50 },
    { learnerId: 'l2', assignmentId: 'work-2', pointsEarned: 50 },
    { learnerId: 'l2', assignmentId: 'final', pointsEarned: 50 }
  ]);
  assert.equal(result.learnerCount, 2);
  assert.equal(result.gradedCount, 2);
  assert.equal(result.averagePercentage, 70);
  assert.equal(result.medianPercentage, 70);
  assert.equal(result.passRate, 50);
  assert.deepEqual({ ...result.gradeDistribution }, { A: 1, F: 1 });
});

test('rejects duplicate submissions, invalid scores, and invalid penalties', () => {
  assert.throws(() => normalizeSubmissions([
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 10 },
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 20 }
  ], scheme().assignments), /duplicate/);
  assert.throws(() => calculateGradebook(scheme(), [
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 101 }
  ]), /outside/);
  assert.throws(() => calculateGradebook(scheme(), [
    { learnerId: 'l1', assignmentId: 'work-1', pointsEarned: 10, latePenaltyPercentage: 110 }
  ]), /late penalty/);
});

test('supports a grade override for a learner with no submissions', () => {
  const result = calculateGradebook(scheme(), [], {
    gradeOverrides: { l2: { percentage: 72, reason: 'Manual completion review' } }
  });
  assert.equal(result.learnerCount, 1);
  assert.equal(result.learners[0].status, 'GRADED');
  assert.equal(result.learners[0].letterGrade, 'C');
});

test('rejects invalid passing thresholds and missing policies', () => {
  assert.throws(() => calculateGradebook(scheme(), [], { passingThreshold: 120 }), /passingThreshold/);
  assert.throws(() => normalizeScheme(scheme({ missingPolicy: 'guess' })), /missingPolicy/);
});

test('returns not graded when all category work is excused or absent under exclude policy', () => {
  const result = calculateGradebook(scheme({ missingPolicy: 'exclude' }), [
    { learnerId: 'l1', assignmentId: 'work-1', status: 'excused' }
  ]);
  assert.equal(result.learners[0].status, 'NOT_GRADED');
  assert.equal(result.averagePercentage, null);
});
