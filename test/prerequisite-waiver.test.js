'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {evaluatePrerequisiteWaiver}=require('../lib/prerequisite-waiver');
test('marks complete waiver requests ready for review',()=>{const r=evaluatePrerequisiteWaiver({prerequisiteIds:['a','b'],completedIds:['a'],reason:'Relevant prior professional experience'}); assert.equal(r.eligibleForReview,true); assert.deepEqual(r.outstandingPrerequisites,['b']);});
test('rejects short reasons and unnecessary waivers',()=>{assert.equal(evaluatePrerequisiteWaiver({prerequisiteIds:['a'],reason:'no'}).eligibleForReview,false); assert.equal(evaluatePrerequisiteWaiver({prerequisiteIds:['a'],completedIds:['a'],reason:'A sufficiently long explanation'}).eligibleForReview,false);});
