'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {validateSubmissionIntegrity}=require('../lib/submission-integrity');
test('accepts complete submission metadata and normalizes date',()=>{const r=validateSubmissionIntegrity({submissionId:'s1',learnerId:'l1',assignmentId:'a1',submittedAt:'2026-01-01',checksum:'abc'}); assert.equal(r.valid,true); assert.ok(r.normalized.submittedAt.includes('T'));});
test('reports missing identifiers and invalid timestamps',()=>{const r=validateSubmissionIntegrity({}); assert.equal(r.valid,false); assert.ok(r.errors.includes('INVALID_SUBMITTED_AT'));});
