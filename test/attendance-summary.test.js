'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const { summarizeAttendance } = require('../lib/attendance-summary');
test('summarizes attendance counts and rate', () => {
 assert.deepEqual(summarizeAttendance([{status:'present'},{status:'late'},{status:'absent'}]), {total:3,present:1,late:1,absent:1,attendanceRate:66.67});
});
test('returns zero rate for no records', () => assert.equal(summarizeAttendance([]).attendanceRate,0));
test('rejects non-array input', () => assert.throws(()=>summarizeAttendance(null),TypeError));