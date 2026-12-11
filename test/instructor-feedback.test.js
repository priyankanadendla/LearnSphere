'use strict'; const test=require('node:test'); const assert=require('node:assert/strict'); const {summarizeResponses,needsFollowUp}=require('../lib/instructor-feedback');
test('summarizes valid ratings',()=>assert.deepEqual(summarizeResponses([{rating:4},{rating:2},{rating:9}]),{count:2,average:3}));
test('returns empty summary',()=>assert.deepEqual(summarizeResponses([]),{count:0,average:null}));
test('flags low ratings without replies',()=>{assert.equal(needsFollowUp({rating:2}),true);assert.equal(needsFollowUp({rating:2,repliedAt:'now'}),false);});
