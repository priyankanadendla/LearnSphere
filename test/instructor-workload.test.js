'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {calculateInstructorWorkload}=require('../lib/instructor-workload');
test('groups and totals instructor hours',()=>assert.deepEqual(calculateInstructorWorkload([{instructorId:'i2',hours:2},{instructorId:'i1',hours:3},{instructorId:'i2',hours:1.5}]),[{instructorId:'i1',totalHours:3},{instructorId:'i2',totalHours:3.5}]));
test('ignores invalid assignments',()=>assert.deepEqual(calculateInstructorWorkload([{instructorId:'x',hours:-2},{hours:3}]),[]));
test('rejects non-array input',()=>assert.throws(()=>calculateInstructorWorkload(null),TypeError));