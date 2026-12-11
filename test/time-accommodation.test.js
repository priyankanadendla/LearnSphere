'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {calculateAssessmentDuration}=require('../lib/time-accommodation');
test('adds approved extra time percentage',()=>{assert.equal(calculateAssessmentDuration(60,25).durationMinutes,75);});
test('caps excessive accommodations at configured maximum',()=>{const r=calculateAssessmentDuration(100,200,180); assert.equal(r.durationMinutes,180); assert.equal(r.capped,true);});
