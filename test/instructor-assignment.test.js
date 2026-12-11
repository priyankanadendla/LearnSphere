'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {validateInstructorAssignment}=require('../lib/instructor-assignment');
test('accepts unique assignments within instructor limit',()=>{const r=validateInstructorAssignment('i1',['c1','c2'],3); assert.equal(r.valid,true); assert.equal(r.remainingSlots,1);});
test('rejects duplicates and over-limit assignments',()=>{assert.equal(validateInstructorAssignment('i1',['c1','c1'],3).valid,false); assert.equal(validateInstructorAssignment('i1',['a','b','c'],2).valid,false);});
