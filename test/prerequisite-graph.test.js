'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {findCircularPrerequisites}=require('../lib/prerequisite-graph');
test('detects a prerequisite cycle',()=>assert.deepEqual(findCircularPrerequisites({A:['B'],B:['C'],C:['A']}),[['A','B','C','A']]));
test('returns no cycles for an acyclic graph',()=>assert.deepEqual(findCircularPrerequisites({A:['B'],B:['C'],C:[]}),[]));
test('rejects invalid graph input',()=>assert.throws(()=>findCircularPrerequisites([]),TypeError));