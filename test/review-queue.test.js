'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const queueApi = require('../lib/review-queue');

const asOf = '2026-12-20T12:00:00Z';
const reviews = [
  { id: 'r1', learnerId: 'l1', courseId: 'c1', kind: 'PROJECT', priority: 'NORMAL',
    createdAt: '2026-12-18T12:00:00Z', dueAt: '2026-12-19T12:00:00Z', estimatedMinutes: 30 },
  { id: 'r2', learnerId: 'l2', courseId: 'c1', kind: 'QUIZ', priority: 'URGENT',
    createdAt: '2026-12-20T10:00:00Z', dueAt: '2026-12-21T12:00:00Z', estimatedMinutes: 10 },
  { id: 'r3', learnerId: 'l3', courseId: 'c2', kind: 'PROJECT', priority: 'LOW',
    state: 'COMPLETED', createdAt: '2026-12-10T10:00:00Z', estimatedMinutes: 20 }
];

test('normalizes reviews and applies defaults', () => {
  const review = queueApi.normalizeReview(reviews[0], 0);
  assert.equal(review.state, 'PENDING');
  assert.equal(review.priority, 'NORMAL');
  assert.deepEqual(review.tags, []);
});

test('rejects invalid review states, priorities, and dates', () => {
  assert.throws(() => queueApi.normalizeReview({ ...reviews[0], state: 'UNKNOWN' }, 0), /state/);
  assert.throws(() => queueApi.normalizeReview({ ...reviews[0], priority: 'BLOCKER' }, 0), /priority/);
  assert.throws(() => queueApi.normalizeReview({ ...reviews[0], dueAt: '2020-01-01' }, 0), /precede/);
  assert.throws(() => queueApi.normalizeReview({ ...reviews[0], estimatedMinutes: 0 }, 0), /greater than zero/);
});

test('sorts active reviews by urgency and excludes closed work', () => {
  const result = queueApi.buildReviewQueue(reviews, asOf);
  assert.equal(result.length, 2);
  assert.equal(result[0].id, 'r2');
  assert.equal(result[1].id, 'r1');
  assert.ok(result[1].urgency.overdueHours > 0);
});

test('uses stable tie breakers for reviews with the same urgency', () => {
  const base = { learnerId: 'l', courseId: 'c', kind: 'QUIZ', priority: 'NORMAL',
    createdAt: '2026-12-20T10:00:00Z', estimatedMinutes: 10 };
  const result = queueApi.buildReviewQueue([
    { ...base, id: 'b' }, { ...base, id: 'a' }
  ], asOf);
  assert.deepEqual(result.map(item => item.id), ['a', 'b']);
});

test('rejects duplicate review ids', () => {
  assert.throws(() => queueApi.buildReviewQueue([
    reviews[0], { ...reviews[1], id: 'r1' }
  ], asOf), /unique/);
});

test('assigns only eligible reviewers with sufficient capacity and skills', () => {
  const reviewers = [
    { id: 'reviewer-1', skills: ['PROJECT'], capacityMinutes: 60, assignedMinutes: 10 },
    { id: 'reviewer-2', skills: ['QUIZ'], capacityMinutes: 60, assignedMinutes: 0 }
  ];
  const assigned = queueApi.assignReview(reviews[0], reviewers, 'reviewer-1');
  assert.equal(assigned.state, 'IN_REVIEW');
  assert.equal(assigned.reviewerId, 'reviewer-1');
  assert.throws(() => queueApi.assignReview(reviews[0], reviewers, 'reviewer-2'), /skill/);
  assert.throws(() => queueApi.assignReview(reviews[0], [
    { id: 'reviewer-3', capacityMinutes: 5, assignedMinutes: 0 }
  ], 'reviewer-3'), /capacity/);
});

test('recommends the least utilized eligible reviewer first', () => {
  const recommendations = queueApi.recommendReviewer(reviews[0], [
    { id: 'r-a', capacityMinutes: 100, assignedMinutes: 50, skills: ['PROJECT'] },
    { id: 'r-b', capacityMinutes: 100, assignedMinutes: 10, skills: ['PROJECT'] },
    { id: 'r-c', capacityMinutes: 100, assignedMinutes: 0, skills: ['QUIZ'] }
  ]);
  assert.deepEqual(recommendations.map(item => item.reviewerId), ['r-b', 'r-a']);
});

test('summarizes queue states, urgency, and average age', () => {
  const result = queueApi.summarizeQueue(reviews, asOf);
  assert.equal(result.total, 3);
  assert.equal(result.active, 2);
  assert.equal(result.byState.COMPLETED, 1);
  assert.equal(result.overdue, 1);
  assert.equal(result.dueWithin24Hours, 1);
  assert.equal(result.averageActiveAgeHours, 25);
});

test('reports reviewer workload while ignoring unassigned reviews', () => {
  const result = queueApi.workloadByReviewer([
    { ...reviews[0], reviewerId: 'reviewer-1', state: 'IN_REVIEW' },
    { ...reviews[1], reviewerId: 'reviewer-1', state: 'COMPLETED' },
    reviews[2]
  ], [{ id: 'reviewer-1', capacityMinutes: 60 }]);
  assert.equal(result[0].assignedCount, 2);
  assert.equal(result[0].completedCount, 1);
  assert.equal(result[0].activeCount, 1);
  assert.equal(result[0].estimatedMinutes, 40);
});

test('normalizes reviewer capacity and rejects invalid capacity values', () => {
  assert.throws(() => queueApi.normalizeReviewers([
    { id: 'r1', capacityMinutes: -1 }
  ]), /negative/);
  assert.throws(() => queueApi.normalizeReviewers([
    { id: 'r1', capacityMinutes: 10 }, { id: 'r1', capacityMinutes: 20 }
  ]), /unique/);
});
