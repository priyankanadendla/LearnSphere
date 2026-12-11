'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {summarizeRatings}=require('../lib/course-ratings');
test('calculates average and distribution',()=>assert.deepEqual(summarizeRatings([5,4,4,2,8]),{count:4,average:3.75,distribution:{1:0,2:1,3:0,4:2,5:1}}));
test('handles empty ratings',()=>assert.equal(summarizeRatings([]).average,0));
test('rejects non-array input',()=>assert.throws(()=>summarizeRatings('5'),TypeError));