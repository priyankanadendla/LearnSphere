'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const sla = require('../lib/review-sla-analytics');

const reviews = [
  { id: 'r1', courseId: 'c1', reviewerId: 'i1', createdAt: '2026-12-10T00:00:00Z',
    completedAt: '2026-12-11T00:00:00Z', slaHours: 36 },
  { id: 'r2', courseId: 'c1', reviewerId: 'i2', createdAt: '2026-12-15T00:00:00Z',
    dueAt: '2026-12-19T00:00:00Z', slaHours: 48 },
  { id: 'r3', courseId: 'c2', reviewerId: 'i1', createdAt: '2026-12-19T00:00:00Z',
    completedAt: '2026-12-20T06:00:00Z', slaHours: 12 }
];

test('normalizes review timestamps and optional SLA values', () => {
  const normalized = sla.normalizeReview(reviews[0], 0);
  assert.equal(normalized.id, 'r1');
  assert.equal(normalized.state, 'COMPLETED');
  assert.equal(normalized.slaHours, 36);
});

test('rejects invalid timestamps and SLA targets', () => {
  assert.throws(() => sla.normalizeReview({ ...reviews[0], completedAt: 'invalid' }, 0), /valid date/);
  assert.throws(() => sla.normalizeReview({ ...reviews[0], completedAt: '2026-12-09' }, 0), /cannot precede/);
  assert.throws(() => sla.normalizeReview({ ...reviews[0], slaHours: 0 }, 0), /positive/);
});

test('calculates turnaround percentiles and open review aging', () => {
  const result = sla.calculateReviewSla(reviews, '2026-12-20T12:00:00Z');
  assert.equal(result.totalReviews, 3);
  assert.equal(result.completedReviews, 2);
  assert.equal(result.openReviews, 1);
  assert.equal(result.completedTurnaroundHours.average, 27);
  assert.equal(result.completedTurnaroundHours.median, 27);
  assert.equal(result.openAgeHours.maximum, 132);
});

test('counts SLA compliance only where a target is supplied', () => {
  const result = sla.calculateReviewSla(reviews, '2026-12-20T12:00:00Z');
  assert.equal(result.sla.evaluatedCount, 3);
  assert.equal(result.sla.onTimeCount, 1);
  assert.equal(result.sla.breachedCount, 2);
  assert.equal(result.sla.onTimePercentage, 33.33);
});

test('reports open reviews beyond due date and buckets their age', () => {
  const result = sla.calculateReviewSla(reviews, '2026-12-20T12:00:00Z');
  assert.equal(result.overdueOpenReviews, 1);
  assert.equal(result.aging.THREE_TO_SEVEN_DAYS, 1);
});

test('groups SLA results by course or reviewer', () => {
  const byCourse = sla.groupSlaBy(reviews, '2026-12-20T12:00:00Z', 'courseId');
  assert.equal(byCourse.length, 2);
  assert.equal(byCourse[0].courseId, 'c1');
  const byReviewer = sla.groupSlaBy(reviews, '2026-12-20T12:00:00Z', 'reviewerId');
  assert.equal(byReviewer.length, 2);
  assert.throws(() => sla.groupSlaBy(reviews, '2026-12-20', 'learnerId'), /dimension/);
});

test('identifies completed and open SLA breaches with clear reasons', () => {
  const breaches = sla.identifySlaBreaches(reviews, '2026-12-20T12:00:00Z');
  assert.equal(breaches.length, 2);
  assert.ok(breaches.some(item => item.reviewId === 'r3' && item.reasons.includes('SLA_EXCEEDED')));
  assert.ok(breaches.some(item => item.reviewId === 'r2' && item.reasons.includes('DUE_DATE_PASSED')));
});

test('returns null for unavailable turnaround and compliance statistics', () => {
  const result = sla.calculateReviewSla([], '2026-12-20');
  assert.equal(result.completedTurnaroundHours.average, null);
  assert.equal(result.openAgeHours.maximum, null);
  assert.equal(result.sla.onTimePercentage, null);
});

test('rejects duplicate review identifiers', () => {
  assert.throws(() => sla.calculateReviewSla([reviews[0], reviews[0]], '2026-12-20'), /unique/);
});
