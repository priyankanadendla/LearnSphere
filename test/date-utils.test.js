const test = require('node:test'); const assert = require('node:assert/strict');
const { parseISODate, isPastDue } = require('../lib/date-utils');
test('strict ISO parser rejects impossible calendar dates', () => { assert.ok(parseISODate('2028-02-29')); assert.equal(parseISODate('2027-02-29'), null); assert.equal(parseISODate('2026-2-01'), null); });
test('past due comparison uses UTC calendar days', () => { const now = new Date('2026-12-20T12:00:00Z'); assert.equal(isPastDue('2026-12-19', now), true); assert.equal(isPastDue('2026-12-20', now), false); assert.equal(isPastDue('bad', now), false); });
