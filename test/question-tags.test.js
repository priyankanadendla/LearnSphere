'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {normalizeTags,filterByTags}=require('../lib/question-tags');
test('normalizes unique tags',()=>assert.deepEqual(normalizeTags([' Java ','java','SQL','']),['java','sql']));
test('filters questions requiring all tags',()=>assert.deepEqual(filterByTags([{id:1,tags:['java','sql']},{id:2,tags:['java']}],['java','sql']).map(x=>x.id),[1]));
test('supports any-tag matching',()=>assert.deepEqual(filterByTags([{id:1,tags:['sql']},{id:2,tags:['html']}],['sql','css'],'any').map(x=>x.id),[1]));
