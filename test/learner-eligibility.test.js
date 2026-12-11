'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {checkLearnerEligibility}=require('../lib/learner-eligibility');
test('approves learner who meets level and prerequisites',()=>assert.deepEqual(checkLearnerEligibility({level:3,completedCourses:['A']},{minimumLevel:2,prerequisites:['A']}),{eligible:true,reasons:[]}));
test('reports missing level and prerequisites',()=>{const r=checkLearnerEligibility({level:1,completedCourses:[]},{minimumLevel:2,prerequisites:['A']});assert.equal(r.eligible,false);assert.equal(r.reasons.length,2);});
test('requires learner and course details',()=>assert.equal(checkLearnerEligibility(null,{}).eligible,false));