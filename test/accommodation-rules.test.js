'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {validateAccommodation}=require('../lib/accommodation-rules');
test('accepts valid accommodation',()=>assert.deepEqual(validateAccommodation({learnerId:'u1',assessmentId:'a1',extraMinutes:30}),{valid:true,errors:[]}));
test('rejects missing identifiers',()=>assert.equal(validateAccommodation({extraMinutes:10}).valid,false));
test('rejects excessive time',()=>assert.equal(validateAccommodation({learnerId:'u',assessmentId:'a',extraMinutes:181}).valid,false));
