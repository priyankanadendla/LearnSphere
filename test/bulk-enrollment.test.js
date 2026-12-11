'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {validateBulkEnrollment}=require('../lib/bulk-enrollment');
test('approves unique learners up to remaining capacity',()=>{const r=validateBulkEnrollment(['a','b','c'],3,['x']); assert.deepEqual(r.approved,['a','b']); assert.equal(r.remainingCapacity,0); assert.equal(r.rejected[0].reason,'COURSE_CAPACITY_REACHED');});
test('rejects duplicates and invalid ids',()=>{const r=validateBulkEnrollment(['a','a',''],5); assert.deepEqual(r.approved,['a']); assert.equal(r.rejected.length,2);});
