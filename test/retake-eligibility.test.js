'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {evaluateRetakeEligibility}=require('../lib/retake-eligibility');
test('allows retake when attempts remain and cooldown is complete',()=>{assert.deepEqual(evaluateRetakeEligibility({attemptsUsed:1,maxAttempts:3,passingScore:60,latestScore:45}),{eligible:true,remainingAttempts:2,reasons:[]});});
test('reports all blocking reasons',()=>{const r=evaluateRetakeEligibility({attemptsUsed:3,maxAttempts:3,passingScore:60,latestScore:70,cooldownComplete:false}); assert.equal(r.eligible,false); assert.equal(r.reasons.length,3);});
