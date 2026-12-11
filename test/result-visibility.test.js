'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {canViewResult}=require('../lib/result-visibility');
test('allows admins to view unpublished results',()=>assert.equal(canViewResult({role:'ADMIN'}),true));
test('requires publication and ownership for learners',()=>{assert.equal(canViewResult({published:true,learnerId:'u1',ownerId:'u1'}),true);assert.equal(canViewResult({published:false,learnerId:'u1',ownerId:'u1'}),false);});
test('instructor access requires explicit permission',()=>assert.equal(canViewResult({role:'INSTRUCTOR'}),false));
