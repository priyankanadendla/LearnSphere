'use strict';

/**
 * Course equivalency evaluation for transfer-credit and curriculum-mapping
 * workflows. The module is policy-driven: it never grants
 * credit automatically and returns the evidence behind every recommendation.
 */

const DEFAULT_POLICY = Object.freeze({
  minimumOutcomeCoverage: 0.7,
  minimumHourRatio: 0.8,
  maximumHourRatio: 1.25,
  minimumGrade: 'C',
  gradeOrder: Object.freeze(['F', 'D', 'C', 'B', 'A'])
});

function requireObject(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new TypeError(name + ' must be an object');
  }
}

function requireArray(value, name) {
  if (!Array.isArray(value)) throw new TypeError(name + ' must be an array');
}

function requiredText(value, name) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(name + ' must be a non-empty string');
  }
  return value.trim();
}

function finiteNumber(value, name) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new TypeError(name + ' must be finite');
  return number;
}

function normalizeToken(value) {
  return requiredText(String(value), 'outcome').toLocaleLowerCase()
    .normalize('NFKC').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}

function normalizeOutcomes(outcomes, name) {
  requireArray(outcomes, name);
  const seen = new Set();
  if (outcomes.length === 0) throw new RangeError(name + ' must contain at least one outcome');
  return outcomes.map((outcome, index) => {
    const id = typeof outcome === 'string'
      ? normalizeToken(outcome)
      : requiredText(outcome.id, name + '[' + index + '].id');
    const label = typeof outcome === 'string'
      ? outcome.trim()
      : requiredText(outcome.label || outcome.id, name + '[' + index + '].label');
    const key = normalizeToken(id);
    if (seen.has(key)) throw new RangeError(name + ' contains duplicate outcome identifiers');
    seen.add(key);
    const weight = typeof outcome === 'string' || outcome.weight === undefined
      ? 1 : finiteNumber(outcome.weight, name + '[' + index + '].weight');
    if (weight <= 0) throw new RangeError('outcome weight must be greater than zero');
    const aliases = typeof outcome === 'string'
      ? [] : [...new Set([normalizeToken(label), ...(outcome.aliases || []).map(normalizeToken)])];
    return { id: key, label, weight, aliases };
  });
}

function normalizeCourse(course, name) {
  requireObject(course, name);
  const id = requiredText(course.id, name + '.id');
  const title = requiredText(course.title, name + '.title');
  const hours = finiteNumber(course.contactHours, name + '.contactHours');
  if (hours <= 0) throw new RangeError(name + '.contactHours must be greater than zero');
  const grade = course.grade == null ? null : requiredText(String(course.grade), name + '.grade').toUpperCase();
  return {
    id,
    title,
    contactHours: hours,
    grade,
    outcomes: normalizeOutcomes(course.outcomes, name + '.outcomes'),
    institution: course.institution == null ? null : String(course.institution).trim(),
    completedAt: course.completedAt == null ? null : String(course.completedAt)
  };
}

function normalizePolicy(policy = {}) {
  requireObject(policy, 'policy');
  const minimumOutcomeCoverage = policy.minimumOutcomeCoverage === undefined
    ? DEFAULT_POLICY.minimumOutcomeCoverage : finiteNumber(policy.minimumOutcomeCoverage, 'minimumOutcomeCoverage');
  const minimumHourRatio = policy.minimumHourRatio === undefined
    ? DEFAULT_POLICY.minimumHourRatio : finiteNumber(policy.minimumHourRatio, 'minimumHourRatio');
  const maximumHourRatio = policy.maximumHourRatio === undefined
    ? DEFAULT_POLICY.maximumHourRatio : finiteNumber(policy.maximumHourRatio, 'maximumHourRatio');
  if (minimumOutcomeCoverage < 0 || minimumOutcomeCoverage > 1) {
    throw new RangeError('minimumOutcomeCoverage must be between 0 and 1');
  }
  if (minimumHourRatio <= 0 || maximumHourRatio < minimumHourRatio) {
    throw new RangeError('hour ratio policy bounds are invalid');
  }
  const gradeOrder = policy.gradeOrder === undefined
    ? [...DEFAULT_POLICY.gradeOrder] : policy.gradeOrder.map(value => requiredText(value, 'gradeOrder entry').toUpperCase());
  if (!gradeOrder.length || new Set(gradeOrder).size !== gradeOrder.length) {
    throw new RangeError('gradeOrder must contain unique grade labels');
  }
  const minimumGrade = policy.minimumGrade === undefined
    ? DEFAULT_POLICY.minimumGrade : requiredText(policy.minimumGrade, 'minimumGrade').toUpperCase();
  if (!gradeOrder.includes(minimumGrade)) throw new RangeError('minimumGrade must exist in gradeOrder');
  return { minimumOutcomeCoverage, minimumHourRatio, maximumHourRatio, minimumGrade, gradeOrder };
}

function buildOutcomeIndex(outcomes) {
  const index = new Map();
  for (const outcome of outcomes) {
    for (const token of [outcome.id, ...outcome.aliases]) {
      if (!index.has(token)) index.set(token, outcome);
    }
  }
  return index;
}

function matchOutcomes(sourceOutcomes, targetOutcomes) {
  const sourceIndex = buildOutcomeIndex(sourceOutcomes);
  const matches = [];
  const unmatched = [];
  for (const target of targetOutcomes) {
    const candidates = [target.id, ...target.aliases];
    const source = candidates.map(token => sourceIndex.get(token)).find(Boolean);
    if (source) {
      matches.push({
        targetOutcomeId: target.id,
        targetOutcomeLabel: target.label,
        sourceOutcomeId: source.id,
        sourceOutcomeLabel: source.label,
        weight: target.weight
      });
    } else {
      unmatched.push({ outcomeId: target.id, label: target.label, weight: target.weight });
    }
  }
  const totalWeight = targetOutcomes.reduce((sum, item) => sum + item.weight, 0);
  const matchedWeight = matches.reduce((sum, item) => sum + item.weight, 0);
  return {
    matches,
    unmatched,
    targetOutcomeCount: targetOutcomes.length,
    matchedOutcomeCount: matches.length,
    coverage: totalWeight ? matchedWeight / totalWeight : 0
  };
}

function evaluateGrade(sourceGrade, policy) {
  if (sourceGrade === null) return { accepted: false, reason: 'GRADE_NOT_PROVIDED' };
  const sourceIndex = policy.gradeOrder.indexOf(sourceGrade);
  const minimumIndex = policy.gradeOrder.indexOf(policy.minimumGrade);
  if (sourceIndex < 0) return { accepted: false, reason: 'GRADE_NOT_RECOGNIZED' };
  return {
    accepted: sourceIndex >= minimumIndex,
    reason: sourceIndex >= minimumIndex ? null : 'GRADE_BELOW_POLICY_MINIMUM'
  };
}

/**
 * Compare one completed source course with one destination course.
 * The returned status is a recommendation only; an authorized reviewer must
 * make the final transfer-credit decision.
 */
function evaluateCourseEquivalency(sourceInput, targetInput, policyInput = {}) {
  const source = normalizeCourse(sourceInput, 'sourceCourse');
  const target = normalizeCourse(targetInput, 'targetCourse');
  const policy = normalizePolicy(policyInput);
  const outcomeMatch = matchOutcomes(source.outcomes, target.outcomes);
  const hourRatio = source.contactHours / target.contactHours;
  const grade = evaluateGrade(source.grade, policy);
  const checks = {
    outcomeCoverage: outcomeMatch.coverage >= policy.minimumOutcomeCoverage,
    contactHours: hourRatio >= policy.minimumHourRatio && hourRatio <= policy.maximumHourRatio,
    grade: grade.accepted
  };
  const reasons = [];
  if (!checks.outcomeCoverage) reasons.push('INSUFFICIENT_OUTCOME_COVERAGE');
  if (!checks.contactHours) reasons.push('CONTACT_HOURS_OUTSIDE_POLICY');
  if (!checks.grade) reasons.push(grade.reason);
  const eligible = Object.values(checks).every(Boolean);
  return {
    sourceCourseId: source.id,
    sourceCourseTitle: source.title,
    targetCourseId: target.id,
    targetCourseTitle: target.title,
    recommendation: eligible ? 'ELIGIBLE_FOR_REVIEW' : 'NOT_ELIGIBLE',
    requiresHumanApproval: true,
    checks,
    reasons,
    outcomeMapping: {
      ...outcomeMatch,
      coveragePercentage: Math.round(outcomeMatch.coverage * 10000) / 100
    },
    contactHours: {
      source: source.contactHours,
      target: target.contactHours,
      ratio: Math.round(hourRatio * 10000) / 10000,
      minimumRatio: policy.minimumHourRatio,
      maximumRatio: policy.maximumHourRatio
    },
    grade: {
      submitted: source.grade,
      minimum: policy.minimumGrade,
      accepted: grade.accepted
    },
    sourceInstitution: source.institution,
  };
}

function evaluateTransferRequest(sourceCourse, targetCourses, policy = {}) {
  requireArray(targetCourses, 'targetCourses');
  const results = targetCourses.map(target =>
    evaluateCourseEquivalency(sourceCourse, target, policy)
  );
  return {
    sourceCourseId: requiredText(sourceCourse.id, 'sourceCourse.id'),
    targetCount: results.length,
    eligibleCount: results.filter(item => item.recommendation === 'ELIGIBLE_FOR_REVIEW').length,
    results: results.sort((left, right) =>
      right.outcomeMapping.coverage - left.outcomeMapping.coverage ||
      left.targetCourseTitle.localeCompare(right.targetCourseTitle)
    )
  };
}

function summarizeTransferReviews(reviews) {
  requireArray(reviews, 'reviews');
  const summary = {
    total: reviews.length,
    eligibleForReview: 0,
    notEligible: 0,
    approved: 0,
    rejected: 0,
    pendingDecision: 0,
    averageOutcomeCoverage: null
  };
  let coverageTotal = 0;
  let coverageCount = 0;
  for (const review of reviews) {
    requireObject(review, 'review');
    if (review.recommendation === 'ELIGIBLE_FOR_REVIEW') summary.eligibleForReview += 1;
    else if (review.recommendation === 'NOT_ELIGIBLE') summary.notEligible += 1;
    if (review.decision === 'APPROVED') summary.approved += 1;
    else if (review.decision === 'REJECTED') summary.rejected += 1;
    else summary.pendingDecision += 1;
    const coverage = review.outcomeMapping && Number(review.outcomeMapping.coverage);
    if (Number.isFinite(coverage) && coverage >= 0 && coverage <= 1) {
      coverageTotal += coverage;
      coverageCount += 1;
    }
  }
  summary.averageOutcomeCoverage = coverageCount
    ? Math.round(coverageTotal / coverageCount * 10000) / 100 : null;
  return summary;
}

module.exports = {
  DEFAULT_POLICY,
  normalizeCourse,
  normalizePolicy,
  matchOutcomes,
  evaluateCourseEquivalency,
  evaluateTransferRequest,
  summarizeTransferReviews
};
