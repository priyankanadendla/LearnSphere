'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {classifyAttendanceException}=require('../lib/attendance-exceptions');
test('classifies approved and pending exceptions',()=>{assert.equal(classifyAttendanceException('SICK_LEAVE',true).attendanceStatus,'EXCUSED'); assert.equal(classifyAttendanceException('TECHNICAL_ISSUE').attendanceStatus,'PENDING_REVIEW');});
test('unexcused absence cannot become excused',()=>{assert.equal(classifyAttendanceException('UNEXCUSED',true).attendanceStatus,'ABSENT');});
