'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {normalizeAnswer,answersMatch}=require('../lib/answer-normalization');
test('normalizes whitespace and letter case',()=>{assert.equal(normalizeAnswer('  JavaScript  '),'javascript'); assert.equal(answersMatch(' TRUE ','true'),true);});
test('supports case-sensitive comparisons and rejects objects',()=>{assert.equal(answersMatch('A','a',{caseSensitive:true}),false); assert.throws(()=>normalizeAnswer({answer:1}));});
