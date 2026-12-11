'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {anonymizeLearnerRecord}=require('../lib/anonymize-learner');
test('redacts known personal fields without mutating source',()=>{const input={name:'Asha',email:'a@example.com',course:'Java'}; const result=anonymizeLearnerRecord(input); assert.equal(result.name,'[REDACTED]'); assert.equal(result.course,'Java'); assert.equal(input.name,'Asha');});
test('supports custom replacement and validates inputs',()=>{assert.equal(anonymizeLearnerRecord({phone:'123'},'hidden').phone,'hidden'); assert.throws(()=>anonymizeLearnerRecord([]));});
