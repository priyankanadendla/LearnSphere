'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {filterQuestions}=require('../lib/question-bank');
const data=[{topic:'Java',difficulty:'easy',type:'mcq',active:true},{topic:'SQL',difficulty:'hard',type:'short',active:false}];
test('filters question bank by multiple fields',()=>assert.deepEqual(filterQuestions(data,{topic:'Java',active:true}),[data[0]]));
test('returns all questions when filters are omitted',()=>assert.equal(filterQuestions(data).length,2));
test('rejects non-array question collections',()=>assert.throws(()=>filterQuestions({}),TypeError));