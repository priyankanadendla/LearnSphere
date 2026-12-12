'use strict';

/**
 * Review service-level analytics. Uses completed and open review timestamps
 * supplied by the application; missing timestamps remain unknown rather than
 * being estimated or silently treated as on time.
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
function date(value, name) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) throw new TypeError(name + ' must be a valid date');
  return parsed;
}
function round(value, precision = 2) {
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function normalizeReview(review, index) {
  object(review, 'reviews[' + index + ']');
  const createdAt = date(review.createdAt, 'createdAt');
  const completedAt = review.completedAt == null ? null : date(review.completedAt, 'completedAt');
  const dueAt = review.dueAt == null ? null : date(review.dueAt, 'dueAt');
  if (completedAt && completedAt < createdAt) throw new RangeError('completedAt cannot precede createdAt');
  const slaHours = review.slaHours == null ? null : Number(review.slaHours);
  if (slaHours !== null && (!Number.isFinite(slaHours) || slaHours <= 0)) {
    throw new RangeError('slaHours must be a positive finite number');
  }
  return {
    id: text(review.id, 'review.id'),
    courseId: review.courseId == null ? null : String(review.courseId),
    reviewerId: review.reviewerId == null ? null : String(review.reviewerId),
    createdAt,
    completedAt,
    dueAt,
    slaHours,
    state: review.state || (completedAt ? 'COMPLETED' : 'PENDING')
  };
}

function percentile(values, fraction) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * fraction;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  if (lower === upper) return sorted[lower];
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (position - lower);
}

function agingBucket(hours) {
  if (hours < 24) return 'UNDER_24_HOURS';
  if (hours < 72) return 'ONE_TO_THREE_DAYS';
  if (hours < 168) return 'THREE_TO_SEVEN_DAYS';
  return 'OVER_SEVEN_DAYS';
}

function calculateReviewSla(reviews, asOf) {
  array(reviews, 'reviews');
  const reference = date(asOf, 'asOf');
  const normalized = reviews.map(normalizeReview);
  const ids = normalized.map(item => item.id);
  if (new Set(ids).size !== ids.length) throw new RangeError('review ids must be unique');
  const completedDurations = [];
  const openAges = [];
  const slaEvaluations = [];
  const aging = {
    UNDER_24_HOURS: 0,
    ONE_TO_THREE_DAYS: 0,
    THREE_TO_SEVEN_DAYS: 0,
    OVER_SEVEN_DAYS: 0
  };
  let completedCount = 0;
  let overdueOpenCount = 0;
  for (const review of normalized) {
    if (review.completedAt) {
      completedCount += 1;
      const duration = (review.completedAt - review.createdAt) / 3600000;
      completedDurations.push(duration);
      if (review.slaHours !== null) {
        slaEvaluations.push({ onTime: duration <= review.slaHours, duration, target: review.slaHours });
      }
      continue;
    }
    const age = Math.max(0, (reference - review.createdAt) / 3600000);
    openAges.push(age);
    aging[agingBucket(age)] += 1;
    if (review.dueAt && reference > review.dueAt) overdueOpenCount += 1;
    if (review.slaHours !== null) {
      slaEvaluations.push({ onTime: age <= review.slaHours, duration: age, target: review.slaHours });
    }
  }
  const onTimeCount = slaEvaluations.filter(item => item.onTime).length;
  const knownDurations = completedDurations;
  return {
    totalReviews: normalized.length,
    completedReviews: completedCount,
    openReviews: normalized.length - completedCount,
    overdueOpenReviews: overdueOpenCount,
    completedTurnaroundHours: {
      average: knownDurations.length ? round(knownDurations.reduce((sum, item) => sum + item, 0) / knownDurations.length) : null,
      median: knownDurations.length ? round(percentile(knownDurations, 0.5)) : null,
      percentile90: knownDurations.length ? round(percentile(knownDurations, 0.9)) : null
    },
    openAgeHours: {
      average: openAges.length ? round(openAges.reduce((sum, item) => sum + item, 0) / openAges.length) : null,
      maximum: openAges.length ? round(Math.max(...openAges)) : null
    },
    sla: {
      evaluatedCount: slaEvaluations.length,
      onTimeCount,
      breachedCount: slaEvaluations.length - onTimeCount,
      onTimePercentage: slaEvaluations.length ? round(onTimeCount / slaEvaluations.length * 100) : null
    },
    aging
  };
}

function groupSlaBy(reviews, asOf, dimension) {
  array(reviews, 'reviews');
  if (!['courseId', 'reviewerId'].includes(dimension)) {
    throw new RangeError('dimension must be courseId or reviewerId');
  }
  const groups = new Map();
  for (const [index, raw] of reviews.entries()) {
    const review = normalizeReview(raw, index);
    const key = review[dimension] || '(unassigned)';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(raw);
  }
  return [...groups.entries()].map(([key, items]) => ({
    [dimension]: key,
    ...calculateReviewSla(items, asOf)
  })).sort((left, right) => right.totalReviews - left.totalReviews ||
    String(left[dimension]).localeCompare(String(right[dimension])));
}

function identifySlaBreaches(reviews, asOf) {
  array(reviews, 'reviews');
  const reference = date(asOf, 'asOf');
  return reviews.map(normalizeReview).flatMap(review => {
    const elapsed = review.completedAt
      ? (review.completedAt - review.createdAt) / 3600000
      : (reference - review.createdAt) / 3600000;
    const reasons = [];
    if (review.slaHours !== null && elapsed > review.slaHours) reasons.push('SLA_EXCEEDED');
    if (!review.completedAt && review.dueAt && reference > review.dueAt) reasons.push('DUE_DATE_PASSED');
    if (!reasons.length) return [];
    return [{
      reviewId: review.id,
      courseId: review.courseId,
      reviewerId: review.reviewerId,
      elapsedHours: round(elapsed),
      slaHours: review.slaHours,
      reasons
    }];
  }).sort((left, right) => right.elapsedHours - left.elapsedHours);
}

module.exports = {
  normalizeReview,
  calculateReviewSla,
  groupSlaBy,
  identifySlaBreaches
};
