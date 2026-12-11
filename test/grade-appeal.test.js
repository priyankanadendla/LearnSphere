'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {transitionGradeAppeal}=require('../lib/grade-appeal');
test('allows valid appeal review transitions',()=>{assert.deepEqual(transitionGradeAppeal('SUBMITTED','UNDER_REVIEW'),{previousStatus:'SUBMITTED',status:'UNDER_REVIEW',terminal:false}); assert.equal(transitionGradeAppeal('UNDER_REVIEW','APPROVED').terminal,true);});
test('rejects invalid and terminal transitions',()=>{assert.throws(()=>transitionGradeAppeal('SUBMITTED','APPROVED'),/Invalid/); assert.throws(()=>transitionGradeAppeal('APPROVED','UNDER_REVIEW'),/Invalid/);});
