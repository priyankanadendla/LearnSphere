'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const moderation = require('../lib/rubric-moderation');

const first = {
  submissionId: 'submission-1',
  rubricId: 'rubric-1',
  assessorId: 'assessor-a',
  criteria: [
    { id: 'accuracy', score: 80, weight: 2 },
    { id: 'clarity', score: 70, weight: 1 }
  ]
};
const second = {
  ...first,
  assessorId: 'assessor-b',
  criteria: [
    { id: 'accuracy', score: 75, weight: 2 },
    { id: 'clarity', score: 60, weight: 1 }
  ]
};

test('normalizes assessor marks and calculates weighted score', () => {
  const normalized = moderation.normalizeAssessment(first, 0);
  assert.equal(normalized.criteria.length, 2);
  assert.equal(moderation.weightedScore(normalized.criteria), 76.67);
});

test('rejects invalid scores, weights, and duplicate criteria', () => {
  assert.throws(() => moderation.normalizeAssessment({
    ...first, criteria: [{ id: 'x', score: 101, weight: 1 }]
  }, 0), /between 0 and 100/);
  assert.throws(() => moderation.normalizeAssessment({
    ...first, criteria: [{ id: 'x', score: 50, weight: 0 }]
  }, 0), /positive/);
  assert.throws(() => moderation.normalizeAssessment({
    ...first, criteria: [
      { id: 'x', score: 50, weight: 1 }, { id: 'x', score: 60, weight: 1 }
    ]
  }, 0), /unique/);
});

test('compares two assessors and flags criterion-level disagreement', () => {
  const result = moderation.compareAssessments(first, second, { tolerance: 10 });
  assert.equal(result.submissionId, 'submission-1');
  assert.equal(result.firstWeightedScore, 76.67);
  assert.equal(result.secondWeightedScore, 70);
  assert.equal(result.scoreDifference, 6.67);
  assert.equal(result.agreementCount, 2);
  assert.equal(result.recommendedAction, 'ACCEPT_DOUBLE_MARK');
});

test('requires moderator review when the score difference exceeds tolerance', () => {
  const result = moderation.compareAssessments(first, {
    ...second,
    criteria: [
      { id: 'accuracy', score: 30, weight: 2 },
      { id: 'clarity', score: 20, weight: 1 }
    ]
  }, { tolerance: 5 });
  assert.equal(result.requiresModeration, true);
  assert.equal(result.recommendedAction, 'MODERATOR_REVIEW');
});

test('rejects comparisons across different submissions, rubrics, or assessors', () => {
  assert.throws(() => moderation.compareAssessments(first, {
    ...second, submissionId: 'another'
  }), /same submission/);
  assert.throws(() => moderation.compareAssessments(first, {
    ...second, rubricId: 'another'
  }), /same rubric/);
  assert.throws(() => moderation.compareAssessments(first, first), /two different/);
});

test('rejects mismatched criterion sets and invalid tolerances', () => {
  assert.throws(() => moderation.compareAssessments(first, {
    ...second, criteria: [{ id: 'other', score: 50, weight: 1 }]
  }), /same rubric criteria/);
  assert.throws(() => moderation.compareAssessments(first, second, { tolerance: 101 }), /between 0 and 100/);
});

test('adjudicates all criteria and preserves original rubric weights', () => {
  const comparison = moderation.compareAssessments(first, second, { tolerance: 1 });
  const result = moderation.adjudicateAssessment(comparison, 'moderator-1', [
    { criterionId: 'accuracy', score: 90 },
    { criterionId: 'clarity', score: 80 }
  ], '2026-12-20T12:00:00Z', 'Reviewed supporting evidence.');
  assert.equal(result.moderatorId, 'moderator-1');
  assert.equal(result.finalWeightedScore, 86.67);
  assert.equal(result.finalScores.length, 2);
});

test('requires rationale and complete unique final criterion scores', () => {
  const comparison = moderation.compareAssessments(first, second);
  assert.throws(() => moderation.adjudicateAssessment(comparison, 'm', [
    { criterionId: 'accuracy', score: 90 }
  ], '2026-12-20', 'reason'), /every criterion/);
  assert.throws(() => moderation.adjudicateAssessment(comparison, 'm', [
    { criterionId: 'accuracy', score: 90 },
    { criterionId: 'accuracy', score: 90 }
  ], '2026-12-20', 'reason'), /once/);
  assert.throws(() => moderation.adjudicateAssessment(comparison, 'm', [
    { criterionId: 'accuracy', score: 90 },
    { criterionId: 'clarity', score: 90 }
  ], '2026-12-20', ''), /non-empty/);
});

test('summarizes agreement metrics and handles empty history', () => {
  const comparison = moderation.compareAssessments(first, second);
  assert.deepEqual(moderation.summarizeAssessorAgreement([]), {
    comparisonCount: 0,
    meanScoreDifference: null,
    meanCriterionAgreementPercentage: null,
    moderationRequiredCount: 0
  });
  const summary = moderation.summarizeAssessorAgreement([comparison, comparison]);
  assert.equal(summary.comparisonCount, 2);
  assert.equal(summary.meanScoreDifference, comparison.scoreDifference);
  assert.equal(summary.moderationRequiredCount, 0);
});
