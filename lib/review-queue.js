'use strict';

/**
 * Review queue planning for assessments, submissions, and learner evidence.
 * Queue ordering is explicit and reproducible; this module does not assign
 * reviewers or change submission state without a caller-provided decision.
 */

const PRIORITIES = Object.freeze(['URGENT', 'HIGH', 'NORMAL', 'LOW']);
const REVIEW_STATES = Object.freeze(['PENDING', 'IN_REVIEW', 'COMPLETED', 'CANCELLED']);

function object(value, name) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new TypeError(name + ' must be an object');
}
function array(value, name) {
  if (!Array.isArray(value)) throw new TypeError(name + ' must be an array');
}
function text(value, name) {
  if (typeof value !== 'string' || !value.trim()) throw new TypeError(name + ' must be a non-empty string');
  return value.trim();
}
function date(value, name) {
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) throw new TypeError(name + ' must be a valid date');
  return parsed.toISOString();
}
function number(value, name) {
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new TypeError(name + ' must be finite');
  return parsed;
}
function round(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function normalizeReview(item, index) {
  object(item, 'reviews[' + index + ']');
  const priority = item.priority || 'NORMAL';
  const state = item.state || 'PENDING';
  if (!PRIORITIES.includes(priority)) throw new RangeError('unsupported review priority');
  if (!REVIEW_STATES.includes(state)) throw new RangeError('unsupported review state');
  const createdAt = date(item.createdAt, 'createdAt');
  const dueAt = item.dueAt == null ? null : date(item.dueAt, 'dueAt');
  if (dueAt && new Date(dueAt) < new Date(createdAt)) throw new RangeError('dueAt cannot precede createdAt');
  const estimatedMinutes = item.estimatedMinutes === undefined ? 15 : number(item.estimatedMinutes, 'estimatedMinutes');
  if (estimatedMinutes <= 0) throw new RangeError('estimatedMinutes must be greater than zero');
  return {
    id: text(item.id, 'review.id'),
    learnerId: text(item.learnerId, 'review.learnerId'),
    courseId: text(item.courseId, 'review.courseId'),
    kind: text(item.kind, 'review.kind'),
    priority,
    state,
    createdAt,
    dueAt,
    estimatedMinutes,
    reviewerId: item.reviewerId == null ? null : text(item.reviewerId, 'reviewerId'),
    completedAt: item.completedAt == null ? null : date(item.completedAt, 'completedAt'),
    tags: item.tags === undefined ? [] : item.tags.map(tag => text(tag, 'tag'))
  };
}

function normalizeReviewers(reviewers) {
  array(reviewers, 'reviewers');
  const result = reviewers.map((reviewer, index) => {
    object(reviewer, 'reviewers[' + index + ']');
    const capacityMinutes = number(reviewer.capacityMinutes, 'capacityMinutes');
    if (capacityMinutes < 0) throw new RangeError('capacityMinutes cannot be negative');
    return {
      id: text(reviewer.id, 'reviewer.id'),
      skills: Array.isArray(reviewer.skills) ? reviewer.skills.map(skill => text(skill, 'skill')) : [],
      capacityMinutes,
      assignedMinutes: reviewer.assignedMinutes === undefined ? 0 : number(reviewer.assignedMinutes, 'assignedMinutes')
    };
  });
  if (result.some(item => item.assignedMinutes < 0)) throw new RangeError('assignedMinutes cannot be negative');
  if (new Set(result.map(item => item.id)).size !== result.length) throw new RangeError('reviewer ids must be unique');
  return result;
}

function ageInHours(createdAt, asOf) {
  return Math.max(0, (new Date(asOf) - new Date(createdAt)) / 3600000);
}

function calculateUrgency(review, asOf, options = {}) {
  const now = date(asOf, 'asOf');
  const priorityWeight = { URGENT: 1000, HIGH: 500, NORMAL: 100, LOW: 0 }[review.priority];
  const ageWeight = number(options.ageWeight === undefined ? 2 : options.ageWeight, 'ageWeight');
  const overdueWeight = number(options.overdueWeight === undefined ? 300 : options.overdueWeight, 'overdueWeight');
  const age = ageInHours(review.createdAt, now);
  const overdueHours = review.dueAt
    ? Math.max(0, (new Date(now) - new Date(review.dueAt)) / 3600000) : 0;
  const dueSoonHours = review.dueAt
    ? (new Date(review.dueAt) - new Date(now)) / 3600000 : Infinity;
  return {
    score: round(priorityWeight + age * ageWeight + (overdueHours > 0 ? overdueWeight + overdueHours : 0)),
    ageHours: round(age),
    overdueHours: round(overdueHours),
    dueSoon: dueSoonHours >= 0 && dueSoonHours <= 24
  };
}

function buildReviewQueue(reviews, asOf, options = {}) {
  array(reviews, 'reviews');
  const normalized = reviews.map(normalizeReview);
  const ids = normalized.map(item => item.id);
  if (new Set(ids).size !== ids.length) throw new RangeError('review ids must be unique');
  return normalized
    .filter(item => item.state === 'PENDING' || item.state === 'IN_REVIEW')
    .map(item => ({ ...item, urgency: calculateUrgency(item, asOf, options) }))
    .sort((left, right) =>
      right.urgency.score - left.urgency.score ||
      (left.dueAt || '9999').localeCompare(right.dueAt || '9999') ||
      left.createdAt.localeCompare(right.createdAt) ||
      left.id.localeCompare(right.id)
    );
}

function assignReview(reviewInput, reviewersInput, reviewerId) {
  const review = normalizeReview(reviewInput, 0);
  const reviewers = normalizeReviewers(reviewersInput);
  if (review.state !== 'PENDING') throw new RangeError('only pending reviews can be assigned');
  if (review.reviewerId) throw new RangeError('review already has an assigned reviewer');
  const reviewer = reviewers.find(item => item.id === reviewerId);
  if (!reviewer) throw new RangeError('reviewer was not found');
  if (reviewer.capacityMinutes - reviewer.assignedMinutes < review.estimatedMinutes) {
    throw new RangeError('reviewer does not have enough remaining capacity');
  }
  if (reviewer.skills.length && !reviewer.skills.includes(review.kind)) {
    throw new RangeError('reviewer does not have the required review skill');
  }
  return { ...review, reviewerId: reviewer.id, state: 'IN_REVIEW' };
}

function recommendReviewer(reviewInput, reviewersInput) {
  const review = normalizeReview(reviewInput, 0);
  const reviewers = normalizeReviewers(reviewersInput);
  const eligible = reviewers.filter(reviewer =>
    reviewer.capacityMinutes - reviewer.assignedMinutes >= review.estimatedMinutes &&
    (!reviewer.skills.length || reviewer.skills.includes(review.kind))
  );
  return eligible.map(reviewer => ({
    reviewerId: reviewer.id,
    remainingMinutes: reviewer.capacityMinutes - reviewer.assignedMinutes,
    utilizationPercentage: reviewer.capacityMinutes
      ? round(reviewer.assignedMinutes / reviewer.capacityMinutes * 100) : 0
  })).sort((left, right) =>
    left.utilizationPercentage - right.utilizationPercentage ||
    right.remainingMinutes - left.remainingMinutes ||
    left.reviewerId.localeCompare(right.reviewerId)
  );
}

function summarizeQueue(reviews, asOf) {
  const queue = buildReviewQueue(reviews, asOf);
  const all = reviews.map((item, index) => normalizeReview(item, index));
  const states = Object.fromEntries(REVIEW_STATES.map(state => [state, 0]));
  const priorities = Object.fromEntries(PRIORITIES.map(priority => [priority, 0]));
  for (const review of all) {
    states[review.state] += 1;
    priorities[review.priority] += 1;
  }
  const overdue = queue.filter(item => item.urgency.overdueHours > 0).length;
  const dueSoon = queue.filter(item => item.urgency.dueSoon).length;
  return {
    total: all.length,
    active: queue.length,
    byState: states,
    byPriority: priorities,
    overdue,
    dueWithin24Hours: dueSoon,
    averageActiveAgeHours: queue.length
      ? round(queue.reduce((sum, item) => sum + item.urgency.ageHours, 0) / queue.length) : null
  };
}

function workloadByReviewer(reviews, reviewersInput) {
  array(reviews, 'reviews');
  const reviewers = normalizeReviewers(reviewersInput);
  const totals = new Map(reviewers.map(item => [item.id, {
    reviewerId: item.id,
    assignedCount: 0,
    estimatedMinutes: 0,
    completedCount: 0,
    activeCount: 0
  }]));
  for (const [index, input] of reviews.entries()) {
    const review = normalizeReview(input, index);
    if (!review.reviewerId || !totals.has(review.reviewerId)) continue;
    const row = totals.get(review.reviewerId);
    row.assignedCount += 1;
    row.estimatedMinutes += review.estimatedMinutes;
    if (review.state === 'COMPLETED') row.completedCount += 1;
    if (review.state === 'PENDING' || review.state === 'IN_REVIEW') row.activeCount += 1;
  }
  return [...totals.values()].map(row => ({
    ...row,
    estimatedMinutes: round(row.estimatedMinutes)
  })).sort((a, b) => b.activeCount - a.activeCount || a.reviewerId.localeCompare(b.reviewerId));
}

module.exports = {
  PRIORITIES,
  REVIEW_STATES,
  normalizeReview,
  normalizeReviewers,
  calculateUrgency,
  buildReviewQueue,
  assignReview,
  recommendReviewer,
  summarizeQueue,
  workloadByReviewer
};
