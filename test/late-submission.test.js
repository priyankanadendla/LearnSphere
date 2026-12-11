'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {calculateLatePenalty}=require('../lib/late-submission');
test('applies a capped penalty for late work',()=>{assert.deepEqual(calculateLatePenalty(80,'2026-01-04','2026-01-01',10,30),{lateDays:3,penaltyPercent:30,finalScore:56});});
test('does not penalize early or on-time submissions',()=>{assert.equal(calculateLatePenalty(80,'2026-01-01','2026-01-02').finalScore,80);});
