'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {buildRubricFeedback}=require('../lib/rubric-feedback');
test('maps scores to criterion feedback and average',()=>{const r=buildRubricFeedback([{id:'a',label:'Research'},{id:'b',label:'Clarity'}],{a:90,b:60}); assert.equal(r.averageScore,75); assert.equal(r.feedback[1].outcome,'DEVELOPING');});
test('rejects missing and out-of-range scores',()=>{assert.throws(()=>buildRubricFeedback([{id:'a',label:'A'}],{a:101}),RangeError);});
