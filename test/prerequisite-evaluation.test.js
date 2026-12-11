'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {evaluatePrerequisites}=require('../lib/prerequisite-evaluation');
test('marks learner eligible when all prerequisites are complete',()=>assert.deepEqual(evaluatePrerequisites(['a','b'],['a','b']),{eligible:true,missing:[],completedCount:2,totalRequired:2}));
test('returns missing prerequisite identifiers',()=>assert.deepEqual(evaluatePrerequisites(['a','b'],['a']).missing,['b']));
test('handles no prerequisites',()=>assert.equal(evaluatePrerequisites([],[]).eligible,true));
