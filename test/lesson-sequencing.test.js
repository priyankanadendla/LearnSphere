'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {validateLessonSequence}=require('../lib/lesson-sequencing');
test('accepts unique lesson ids and order values',()=>assert.equal(validateLessonSequence([{id:'a',order:1},{id:'b',order:2}]).valid,true));
test('rejects duplicate ids and order values',()=>{const r=validateLessonSequence([{id:'a',order:1},{id:'a',order:1}]);assert.equal(r.valid,false);assert.ok(r.errors.length>=2);});
test('rejects non-array input',()=>assert.throws(()=>validateLessonSequence({}),TypeError));