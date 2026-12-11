'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeAttendance } = require('../lib/attendance');
test('summarizes attendance and excludes excused sessions from percentage', () => assert.deepEqual(summarizeAttendance([{status:'PRESENT'},{status:'ABSENT'},{status:'EXCUSED'}]), { total:3, present:1, absent:1, excused:1, attendancePercentage:50 }));
test('returns zero percentage for no counted sessions', () => assert.equal(summarizeAttendance([{status:'EXCUSED'}]).attendancePercentage, 0));
test('rejects invalid records', () => assert.throws(() => summarizeAttendance([{status:'LATE'}]), TypeError));
