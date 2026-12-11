'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {summarizeCourseFeedback}=require('../lib/feedback');
test('aggregates ratings and average',()=>assert.deepEqual(summarizeCourseFeedback([{rating:5},{rating:3},{rating:4}]),{total:3,averageRating:4,counts:{1:0,2:0,3:1,4:1,5:1}}));
test('handles empty feedback',()=>assert.equal(summarizeCourseFeedback([]).averageRating,0));
test('rejects out of range ratings',()=>assert.throws(()=>summarizeCourseFeedback([{rating:6}]),RangeError));
