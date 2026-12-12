'use strict';

/**
 * Double-marking and moderation helpers for rubric-based assessment.
 * Scores remain attributed to individual assessors; the module flags
 * disagreements and never silently overwrites an original assessment.
 */

function array(value, name) {
  if (!Array.isArray(value)) throw new TypeError(name + ' must be an array');
}
function object(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(name + ' must be an object');
}
function text(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(name + ' must be a non-empty string');
  return value.trim();
}
function score(value, name) {
  const result = Number(value);
  if (!Number.isFinite(result) || result < 0 || result > 100) throw new RangeError(name + ' must be between 0 and 100');
  return result;
}
function round(value, precision = 2) {
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function normalizeAssessment(input, index) {
  object(input, 'assessments[' + index + ']');
  array(input.criteria, 'assessment.criteria');
  if (!input.criteria.length) throw new RangeError('an assessment needs at least one criterion');
  const criteria = input.criteria.map((item, criterionIndex) => {
    object(item, 'criterion');
    const weight = Number(item.weight);
    if (!Number.isFinite(weight) || weight <= 0) throw new RangeError('criterion weight must be positive');
    return {
      id: text(item.id, 'criterion.id'),
      score: score(item.score, 'criterion.score'),
      weight
    };
  });
  const ids = criteria.map(item => item.id);
  if (new Set(ids).size !== ids.length) throw new RangeError('criterion ids must be unique');
  return {
    submissionId: text(input.submissionId, 'submissionId'),
    assessorId: text(input.assessorId, 'assessorId'),
    rubricId: text(input.rubricId, 'rubricId'),
    assessedAt: input.assessedAt == null ? null : new Date(input.assessedAt).toISOString(),
    criteria
  };
}

function weightedScore(criteria) {
  const totalWeight = criteria.reduce((sum, item) => sum + item.weight, 0);
  return round(criteria.reduce((sum, item) => sum + item.score * item.weight, 0) / totalWeight);
}

function compareAssessments(firstInput, secondInput, options = {}) {
  const first = normalizeAssessment(firstInput, 0);
  const second = normalizeAssessment(secondInput, 1);
  if (first.submissionId !== second.submissionId) throw new RangeError('assessments must reference the same submission');
  if (first.rubricId !== second.rubricId) throw new RangeError('assessments must use the same rubric');
  if (first.assessorId === second.assessorId) throw new RangeError('double marking requires two different assessors');
  const tolerance = options.tolerance === undefined ? 10 : Number(options.tolerance);
  if (!Number.isFinite(tolerance) || tolerance < 0 || tolerance > 100) {
    throw new RangeError('tolerance must be between 0 and 100');
  }
  const firstById = new Map(first.criteria.map(item => [item.id, item]));
  const secondById = new Map(second.criteria.map(item => [item.id, item]));
  if (firstById.size !== secondById.size ||
      [...firstById.keys()].some(id => !secondById.has(id))) {
    throw new RangeError('assessments must score the same rubric criteria');
  }
  const differences = first.criteria.map(left => {
    const right = secondById.get(left.id);
    return {
      criterionId: left.id,
      weight: left.weight,
      firstScore: left.score,
      secondScore: right.score,
      absoluteDifference: round(Math.abs(left.score - right.score)),
      withinTolerance: Math.abs(left.score - right.score) <= tolerance,
      consensusScore: round((left.score + right.score) / 2)
    };
  });
  const firstTotal = weightedScore(first.criteria);
  const secondTotal = weightedScore(second.criteria);
  const totalDifference = round(Math.abs(firstTotal - secondTotal));
  const agreementCount = differences.filter(item => item.withinTolerance).length;
  const agreementPercentage = round(agreementCount / differences.length * 100);
  const requiresModeration = differences.some(item => !item.withinTolerance) ||
    totalDifference > tolerance;
  return {
    submissionId: first.submissionId,
    rubricId: first.rubricId,
    assessors: [first.assessorId, second.assessorId],
    firstWeightedScore: firstTotal,
    secondWeightedScore: secondTotal,
    scoreDifference: totalDifference,
    criterionCount: differences.length,
    agreementCount,
    agreementPercentage,
    requiresModeration,
    recommendedAction: requiresModeration ? 'MODERATOR_REVIEW' : 'ACCEPT_DOUBLE_MARK',
    differences
  };
}

function adjudicateAssessment(comparison, moderatorId, finalScores, at, rationale) {
  object(comparison, 'comparison');
  const moderator = text(moderatorId, 'moderatorId');
  const reason = text(rationale, 'rationale');
  array(finalScores, 'finalScores');
  const expected = new Set(comparison.differences.map(item => item.criterionId));
  const seen = new Set();
  const scores = finalScores.map(item => {
    object(item, 'final score');
    const id = text(item.criterionId, 'criterionId');
    if (!expected.has(id) || seen.has(id)) throw new RangeError('final scores must contain each comparison criterion once');
    seen.add(id);
    return { criterionId: id, score: score(item.score, 'final score') };
  });
  if (seen.size !== expected.size) throw new RangeError('final scores must cover every criterion');
  const timestamp = new Date(at);
  if (Number.isNaN(timestamp.getTime())) throw new TypeError('adjudication timestamp must be valid');
  return {
    submissionId: comparison.submissionId,
    rubricId: comparison.rubricId,
    moderatorId: moderator,
    moderatedAt: timestamp.toISOString(),
    rationale: reason,
    finalScores: scores,
    finalWeightedScore: weightedScore(scores.map(item => {
      const source = comparison.differences.find(row => row.criterionId === item.criterionId);
      return { score: item.score, weight: source.weight };
    }))
  };
}

function summarizeAssessorAgreement(comparisons) {
  array(comparisons, 'comparisons');
  if (!comparisons.length) return {
    comparisonCount: 0,
    meanScoreDifference: null,
    meanCriterionAgreementPercentage: null,
    moderationRequiredCount: 0
  };
  const differences = comparisons.map(item => Number(item.scoreDifference));
  const agreements = comparisons.map(item => Number(item.agreementPercentage));
  if (differences.some(value => !Number.isFinite(value) || value < 0) ||
      agreements.some(value => !Number.isFinite(value) || value < 0 || value > 100)) {
    throw new RangeError('comparison metrics are invalid');
  }
  return {
    comparisonCount: comparisons.length,
    meanScoreDifference: round(differences.reduce((sum, value) => sum + value, 0) / differences.length),
    meanCriterionAgreementPercentage: round(agreements.reduce((sum, value) => sum + value, 0) / agreements.length),
    moderationRequiredCount: comparisons.filter(item => item.requiresModeration === true).length
  };
}

module.exports = {
  normalizeAssessment,
  weightedScore,
  compareAssessments,
  adjudicateAssessment,
  summarizeAssessorAgreement
};
