'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {checkEnrollmentCapacity}=require('../lib/enrollment-capacity');
test('returns remaining enrollment capacity',()=>assert.deepEqual(checkEnrollmentCapacity({capacity:20},15),{available:true,remaining:5,reason:null}));
test('blocks enrollment when course is full',()=>assert.equal(checkEnrollmentCapacity({capacity:2},2).available,false));
test('rejects invalid counts',()=>assert.throws(()=>checkEnrollmentCapacity({capacity:2},-1),RangeError));