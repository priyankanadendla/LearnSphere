'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {recommendNextTopics}=require('../lib/path-recommendations');
test('recommends only unlocked incomplete topics by priority',()=>{const r=recommendNextTopics([{id:'a',priority:1},{id:'b',priority:5,prerequisites:['a']},{id:'c',priority:9,prerequisites:['missing']}],['a']); assert.deepEqual(r.map(x=>x.id),['b']);});
test('supports a zero result limit',()=>{assert.deepEqual(recommendNextTopics([{id:'a'}],[],0),[]);});
