'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {getAvailableLearningItems}=require('../lib/learning-path');
test('returns items whose prerequisites are complete',()=>assert.deepEqual(getAvailableLearningItems([{id:'basics',prerequisites:[]},{id:'loops',prerequisites:['basics']},{id:'arrays',prerequisites:['loops']}],['basics']),['loops']));
test('does not return completed items',()=>assert.deepEqual(getAvailableLearningItems([{id:'x',prerequisites:[]}],['x']),[]));
test('rejects malformed collections',()=>assert.throws(()=>getAvailableLearningItems({},[]),TypeError));
