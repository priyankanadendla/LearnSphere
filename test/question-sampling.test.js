'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {sampleQuestions}=require('../lib/question-sampling');
test('samples repeatably with the same seed',()=>assert.deepEqual(sampleQuestions([1,2,3,4],3,42),sampleQuestions([1,2,3,4],3,42)));
test('does not exceed available questions',()=>assert.equal(sampleQuestions([1,2],5).length,2));
test('rejects invalid sample count',()=>assert.throws(()=>sampleQuestions([1],-1),RangeError));
