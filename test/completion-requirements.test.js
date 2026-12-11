'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {evaluateCourseCompletion}=require('../lib/completion-requirements');
test('confirms completion when all requirements are satisfied',()=>{const r=evaluateCourseCompletion({requiredLessons:['l1','l2'],completedLessonIds:['l1','l2'],passingAssessment:true,attendancePercentage:90,minimumAttendance:75}); assert.equal(r.eligible,true); assert.deepEqual(r.missingLessons,[]);});
test('returns unmet requirements for incomplete learners',()=>{const r=evaluateCourseCompletion({requiredLessons:['l1','l2'],completedLessonIds:['l1'],passingAssessment:false,attendancePercentage:60,minimumAttendance:75}); assert.equal(r.eligible,false); assert.deepEqual(r.missingLessons,['l2']); assert.equal(r.attendanceShortfall,15);});
