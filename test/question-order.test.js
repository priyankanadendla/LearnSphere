'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {orderQuestions}=require('../lib/question-order');
test('orders questions by requested ids',()=>{const a={id:1},b={id:2};assert.deepEqual(orderQuestions([a,b],[2,1]).ordered,[b,a]);});
test('reports ids that are not present',()=>assert.deepEqual(orderQuestions([{id:'a'}],['x']).missing,['x']));
test('rejects invalid collections',()=>assert.throws(()=>orderQuestions({},[]),TypeError));