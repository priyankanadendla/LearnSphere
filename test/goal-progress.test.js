'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {calculateGoalProgress}=require('../lib/goal-progress');
test('calculates remaining amount and completion percentage',()=>assert.deepEqual(calculateGoalProgress({current:3,target:4}),{current:3,target:4,percentage:75,completed:false,remaining:1}));
test('caps progress at one hundred percent',()=>assert.equal(calculateGoalProgress({current:8,target:5}).percentage,100));
test('rejects invalid goal values',()=>assert.throws(()=>calculateGoalProgress({current:1,target:0}),RangeError));