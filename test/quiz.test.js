'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {validateQuizQuestion}=require('../lib/quiz');
test('accepts a valid multiple choice question',()=>assert.deepEqual(validateQuizQuestion({prompt:'2 + 2?',options:['3','4'],correctOption:1}),{valid:true,errors:[]}));
test('reports missing prompt and invalid answer index',()=>assert.equal(validateQuizQuestion({prompt:' ',options:['A','B'],correctOption:2}).valid,false));
test('rejects malformed question input',()=>assert.equal(validateQuizQuestion(null).valid,false));
