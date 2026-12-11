'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {calculateEngagementScore}=require('../lib/engagement-score');
test('calculates capped engagement components and level',()=>{const r=calculateEngagementScore({lessonsCompleted:20,discussionsPosted:10,assessmentsAttempted:5,activeDays:15}); assert.equal(r.score,100); assert.equal(r.level,'HIGH');});
test('returns low engagement for no activity and rejects negatives',()=>{assert.equal(calculateEngagementScore({}).level,'LOW'); assert.throws(()=>calculateEngagementScore({activeDays:-1}));});
