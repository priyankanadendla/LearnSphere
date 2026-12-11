'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {matchesAudience,selectAudience}=require('../lib/announcement-targeting');
test('matches multiple audience conditions',()=>assert.equal(matchesAudience({courseIds:['c1'],cohortId:'2027',status:'ACTIVE'},{courseId:'c1',cohortId:'2027'}),true));
test('rejects non-matching cohort',()=>assert.equal(matchesAudience({cohortId:'2026'},{cohortId:'2027'}),false));
test('selects matching learners',()=>assert.deepEqual(selectAudience([{id:1,status:'ACTIVE'},{id:2,status:'PAUSED'}],{status:'ACTIVE'}).map(x=>x.id),[1]));
