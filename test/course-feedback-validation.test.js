'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {validateCourseFeedback,normalizeCourseFeedback}=require('../lib/course-feedback-validation');
test('accepts valid course feedback',()=>assert.equal(validateCourseFeedback({courseId:'c1',learnerId:'u1',rating:5}).valid,true));
test('rejects ratings outside one to five',()=>assert.equal(validateCourseFeedback({courseId:'c1',learnerId:'u1',rating:6}).valid,false));
test('normalizes identifiers and comment',()=>assert.deepEqual(normalizeCourseFeedback({courseId:1,learnerId:2,rating:4,comment:' good '}),{courseId:'1',learnerId:'2',rating:4,comment:'good'}));
test('rejects oversized comments',()=>assert.throws(()=>normalizeCourseFeedback({courseId:'c',learnerId:'u',rating:3,comment:'x'.repeat(1001)}),TypeError));
