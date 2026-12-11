'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {validateAssessmentBlueprint}=require('../lib/assessment-blueprint');
test('calculates assessment blueprint totals',()=>{const r=validateAssessmentBlueprint([{name:'MCQ',questionCount:5,marksPerQuestion:2},{name:'Short',questionCount:3,marksPerQuestion:5}]); assert.equal(r.valid,true); assert.equal(r.totalQuestions,8); assert.equal(r.totalMarks,25);});
test('flags duplicate sections and invalid counts',()=>{const r=validateAssessmentBlueprint([{name:'A',questionCount:0,marksPerQuestion:1},{name:'A',questionCount:2,marksPerQuestion:1}]); assert.equal(r.valid,false); assert.ok(r.errors.some(e=>e.reason==='DUPLICATE_SECTION_NAME'));});
