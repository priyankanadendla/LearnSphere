'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {calculateRubricScore}=require('../lib/rubric');
test('calculates weighted score',()=>assert.deepEqual(calculateRubricScore([{score:80,weight:2},{score:60,weight:1}]),{score:73.33,totalWeight:3}));
test('rejects empty criteria',()=>assert.throws(()=>calculateRubricScore([]),TypeError));
test('rejects invalid score or weight',()=>assert.throws(()=>calculateRubricScore([{score:110,weight:1}]),RangeError));
