'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {getGradeBand}=require('../lib/grade-bands');
test('maps scores to grade bands',()=>{assert.equal(getGradeBand(92),'A');assert.equal(getGradeBand(84),'B');assert.equal(getGradeBand(59),'F');});
test('supports custom grade scales',()=>assert.equal(getGradeBand(75,[{min:70,grade:'Pass'},{min:0,grade:'Fail'}]),'Pass'));
test('rejects out-of-range scores',()=>assert.throws(()=>getGradeBand(101),RangeError));