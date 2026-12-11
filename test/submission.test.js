'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {validateSubmission}=require('../lib/submission');
const valid={learnerId:'s1',assignmentId:'as1',submittedAt:'2026-12-11T09:00:00Z',fileUrl:'https://files.example.com/work.pdf',fileSizeBytes:1024};
test('accepts a valid assignment submission',()=>assert.deepEqual(validateSubmission(valid),{valid:true,errors:[]}));
test('rejects disallowed file types and oversized files',()=>{const result=validateSubmission({...valid,fileUrl:'https://files.example.com/work.exe',fileSizeBytes:20*1024*1024});assert.equal(result.valid,false);assert.equal(result.errors.length,2)});
test('rejects missing learner and invalid submission date',()=>assert.equal(validateSubmission({...valid,learnerId:'',submittedAt:'bad'}).valid,false));
