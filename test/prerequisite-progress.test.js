'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {summarizePrerequisiteProgress}=require('../lib/prerequisite-progress');
test('summarizes satisfied and missing prerequisites',()=>assert.deepEqual(summarizePrerequisiteProgress(['A','B'],['A']),{total:2,satisfied:1,missing:['B'],percentage:50,ready:false}));
test('marks empty prerequisite list as ready',()=>assert.equal(summarizePrerequisiteProgress([],[]).ready,true));
test('rejects non-array input',()=>assert.throws(()=>summarizePrerequisiteProgress({},[]),TypeError));