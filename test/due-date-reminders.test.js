'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { getDueDateReminder } = require('../lib/due-date-reminders');

test('classifies future, due soon, and overdue assignments', () => {
  const now = '2026-01-01T00:00:00Z';
  assert.equal(getDueDateReminder('2026-01-03T00:00:00Z', now).status, 'SCHEDULED');
  assert.equal(getDueDateReminder('2026-01-01T02:00:00Z', now).matchedThresholdHours, 3);
  assert.equal(getDueDateReminder('2025-12-31T23:00:00Z', now).status, 'OVERDUE');
});
test('rejects invalid dates and thresholds', () => {
  assert.throws(() => getDueDateReminder('bad-date'));
  assert.throws(() => getDueDateReminder('2026-01-02', new Date(), [-1]));
});
