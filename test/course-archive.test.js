'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {canArchiveCourse}=require('../lib/course-archive');
test('allows archiving a completed course',()=>assert.equal(canArchiveCourse({status:'completed',activeEnrollments:0}).allowed,true));
test('blocks archive with active learners or pending assessments',()=>{const r=canArchiveCourse({status:'active',activeEnrollments:2,hasPendingAssessments:true});assert.equal(r.allowed,false);assert.equal(r.reasons.length,2);});
test('requires course details',()=>assert.equal(canArchiveCourse(null).allowed,false));