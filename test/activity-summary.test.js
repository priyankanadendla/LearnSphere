'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {summarizeActivityByDate}=require('../lib/activity-summary');
test('groups learner activity by date',()=>assert.deepEqual(summarizeActivityByDate([{date:'2026-12-10'},{date:'2026-12-10'},{date:'2026-12-11'}]),{counts:{'2026-12-10':2,'2026-12-11':1},days:2,totalEvents:3,invalidEventIndexes:[]}));
test('reports invalid event dates',()=>assert.deepEqual(summarizeActivityByDate([{date:'bad'}]).invalidEventIndexes,[0]));
test('rejects non-array events',()=>assert.throws(()=>summarizeActivityByDate({}),TypeError));