'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {checkAttemptLimit}=require('../lib/attempt-limit');
test('returns remaining attempts',()=>assert.deepEqual(checkAttemptLimit(3,1),{allowed:true,remaining:2,limit:3,used:1}));
test('blocks attempts after limit is reached',()=>assert.equal(checkAttemptLimit(2,2).allowed,false));
test('rejects invalid limits',()=>assert.throws(()=>checkAttemptLimit(0,0),RangeError));