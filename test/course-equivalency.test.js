'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeCourse,
  normalizePolicy,
  matchOutcomes,
  evaluateCourseEquivalency,
  evaluateTransferRequest,
  summarizeTransferReviews
} = require('../lib/course-equivalency');

const source = {
  id: 'source-101',
  title: 'Foundations of Data Analytics',
  contactHours: 45,
  grade: 'B',
  institution: 'North Campus',
  outcomes: [
    { id: 'clean-data', label: 'Clean datasets', aliases: ['data cleaning'], weight: 2 },
    { id: 'summarize-data', label: 'Summarize data', aliases: ['descriptive statistics'] },
    { id: 'visualize-data', label: 'Build visualizations' }
  ]
};

const target = {
  id: 'target-201',
  title: 'Introduction to Business Analytics',
  contactHours: 50,
  outcomes: [
    { id: 'data-cleaning', label: 'Data cleaning', aliases: ['clean datasets'], weight: 2 },
    { id: 'descriptive-statistics', label: 'Descriptive statistics' },
    { id: 'build-visualizations', label: 'Build visualizations' }
  ]
};

test('normalizes course outcomes and preserves caller-owned data', () => {
  const input = structuredClone(source);
  const normalized = normalizeCourse(input, 'course');
  assert.equal(normalized.id, 'source-101');
  assert.equal(normalized.outcomes.length, 3);
  assert.deepEqual(input, source);
});

test('rejects invalid course hours, missing outcomes, and duplicate outcome ids', () => {
  assert.throws(() => normalizeCourse({ ...source, contactHours: 0 }, 'course'), /greater than zero/);
  assert.throws(() => normalizeCourse({ ...source, outcomes: [] }, 'course'), /at least one outcome/);
  assert.throws(() => normalizeCourse({
    ...source,
    outcomes: [{ id: 'same' }, { id: 'same' }]
  }, 'course'), /duplicate/);
});

test('normalizes policy defaults and validates policy boundaries', () => {
  assert.equal(normalizePolicy().minimumOutcomeCoverage, 0.7);
  assert.throws(() => normalizePolicy({ minimumOutcomeCoverage: 1.2 }), /between 0 and 1/);
  assert.throws(() => normalizePolicy({ minimumHourRatio: 1.4, maximumHourRatio: 1.2 }), /bounds/);
  assert.throws(() => normalizePolicy({ minimumGrade: 'Z' }), /must exist/);
});

test('matches outcomes by normalized identifiers and aliases', () => {
  const result = matchOutcomes(
    normalizeCourse(source, 'source').outcomes,
    normalizeCourse(target, 'target').outcomes
  );
  assert.equal(result.matchedOutcomeCount, 3);
  assert.equal(result.coverage, 1);
  assert.equal(result.unmatched.length, 0);
});

test('calculates weighted outcome coverage and identifies missing outcomes', () => {
  const result = matchOutcomes(
    normalizeCourse(source, 'source').outcomes,
    normalizeCourse({ ...target, outcomes: [
      { id: 'clean-data', weight: 3 },
      { id: 'not-covered', weight: 1 }
    ] }, 'target').outcomes
  );
  assert.equal(result.coverage, 0.75);
  assert.equal(result.unmatched[0].outcomeId, 'not covered');
});

test('recommends eligible transfer review when all policy checks pass', () => {
  const result = evaluateCourseEquivalency(source, target);
  assert.equal(result.recommendation, 'ELIGIBLE_FOR_REVIEW');
  assert.equal(result.requiresHumanApproval, true);
  assert.deepEqual(result.reasons, []);
  assert.equal(result.checks.outcomeCoverage, true);
  assert.equal(result.checks.contactHours, true);
  assert.equal(result.checks.grade, true);
});

test('rejects a transfer recommendation when hours, outcomes, or grade fail', () => {
  const result = evaluateCourseEquivalency(
    { ...source, contactHours: 10, grade: 'D' },
    { ...target, outcomes: [{ id: 'unrelated' }] }
  );
  assert.equal(result.recommendation, 'NOT_ELIGIBLE');
  assert.ok(result.reasons.includes('INSUFFICIENT_OUTCOME_COVERAGE'));
  assert.ok(result.reasons.includes('CONTACT_HOURS_OUTSIDE_POLICY'));
  assert.ok(result.reasons.includes('GRADE_BELOW_POLICY_MINIMUM'));
});

test('reports missing and unrecognized grades as separate reasons', () => {
  assert.ok(evaluateCourseEquivalency({ ...source, grade: null }, target)
    .reasons.includes('GRADE_NOT_PROVIDED'));
  assert.ok(evaluateCourseEquivalency({ ...source, grade: 'PASS' }, target)
    .reasons.includes('GRADE_NOT_RECOGNIZED'));
});

test('allows institution-specific policy thresholds', () => {
  const result = evaluateCourseEquivalency(
    { ...source, contactHours: 35, grade: 'C' },
    target,
    { minimumOutcomeCoverage: 0.9, minimumHourRatio: 0.6, maximumHourRatio: 1.1, minimumGrade: 'C' }
  );
  assert.equal(result.recommendation, 'ELIGIBLE_FOR_REVIEW');
});

test('evaluates a transfer request against multiple destination courses', () => {
  const result = evaluateTransferRequest(source, [
    target,
    { ...target, id: 'target-202', title: 'Unrelated Course', outcomes: [{ id: 'unrelated' }] }
  ]);
  assert.equal(result.targetCount, 2);
  assert.equal(result.eligibleCount, 1);
  assert.equal(result.results[0].targetCourseId, 'target-201');
});

test('summarizes review decisions without assuming pending requests are approved', () => {
  const summary = summarizeTransferReviews([
    { recommendation: 'ELIGIBLE_FOR_REVIEW', decision: 'APPROVED', outcomeMapping: { coverage: 1 } },
    { recommendation: 'NOT_ELIGIBLE', decision: 'REJECTED', outcomeMapping: { coverage: 0.2 } },
    { recommendation: 'ELIGIBLE_FOR_REVIEW', outcomeMapping: { coverage: 0.8 } }
  ]);
  assert.deepEqual(summary, {
    total: 3,
    eligibleForReview: 2,
    notEligible: 1,
    approved: 1,
    rejected: 1,
    pendingDecision: 1,
    averageOutcomeCoverage: 66.67
  });
});

test('returns null average coverage for reviews with no valid coverage values', () => {
  assert.equal(summarizeTransferReviews([{ decision: 'PENDING' }]).averageOutcomeCoverage, null);
  assert.throws(() => summarizeTransferReviews([null]), /object/);
});
