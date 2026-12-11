'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {addToWaitlist,promoteNextLearner}=require('../lib/waitlist');
test('adds a learner when the course is full',()=>assert.deepEqual(addToWaitlist(['s1'],'s2',1,1),{status:'WAITLISTED',waitlist:['s1','s2'],position:2}));
test('does not duplicate a learner on the waitlist',()=>assert.equal(addToWaitlist(['s1'],'s1',1,1).status,'ALREADY_WAITLISTED'));
test('promotes the next learner in queue order',()=>assert.deepEqual(promoteNextLearner(['s1','s2']),{learnerId:'s1',remaining:['s2']}));
test('returns empty promotion for an empty queue',()=>assert.deepEqual(promoteNextLearner([]),{learnerId:null,remaining:[]}));
