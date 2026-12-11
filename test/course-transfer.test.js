'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {validateTransfer}=require('../lib/course-transfer');
test('accepts eligible transfer',()=>assert.deepEqual(validateTransfer({fromCourse:'A',toCourse:'B',enrollmentStatus:'ACTIVE'}),{valid:true,errors:[]}));
test('rejects same course and inactive enrollment',()=>{const r=validateTransfer({fromCourse:'A',toCourse:'A',enrollmentStatus:'PENDING'});assert.equal(r.valid,false);assert.equal(r.errors.length,2);});
test('rejects completed enrollment',()=>assert.equal(validateTransfer({fromCourse:'A',toCourse:'B',enrollmentStatus:'ACTIVE',completed:true}).valid,false));
