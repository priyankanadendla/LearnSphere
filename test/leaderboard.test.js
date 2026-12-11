'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {buildLeaderboard}=require('../lib/leaderboard');
test('ranks learners by descending points with stable ties',()=>assert.deepEqual(buildLeaderboard([{name:'Asha',points:20},{name:'Ravi',points:30},{name:'Mina',points:20}]),[{rank:1,name:'Ravi',points:30},{rank:2,name:'Asha',points:20},{rank:3,name:'Mina',points:20}]));
test('returns an empty leaderboard for no learners',()=>assert.deepEqual(buildLeaderboard([]),[]));
test('rejects invalid learner records',()=>assert.throws(()=>buildLeaderboard([{name:'',points:2}]),TypeError));
