'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {summarizeAssessmentScores}=require('../lib/assessment-stats');
test('summarizes percentages, highest, lowest and pass counts',()=>assert.deepEqual(summarizeAssessmentScores([{score:8,total:10},{score:3,total:10},{score:9,total:10}]),{attempts:3,averagePercentage:66.67,highestPercentage:90,lowestPercentage:30,passCount:2,failCount:1}));
test('returns zero statistics for no attempts',()=>assert.equal(summarizeAssessmentScores([]).attempts,0));
test('rejects scores outside their total',()=>assert.throws(()=>summarizeAssessmentScores([{score:11,total:10}]),RangeError));
