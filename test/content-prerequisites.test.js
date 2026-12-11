'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {checkContentAccess}=require('../lib/content-prerequisites');
test('allows content when requirements are complete',()=>assert.deepEqual(checkContentAccess({requires:['intro']},['intro']),{allowed:true,missing:[]}));
test('returns incomplete requirements',()=>assert.deepEqual(checkContentAccess({requires:['a','b']},['a']),{allowed:false,missing:['b']}));
test('allows content without requirements',()=>assert.equal(checkContentAccess({},[]).allowed,true));
