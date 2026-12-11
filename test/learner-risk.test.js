'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {assessLearnerRisk}=require('../lib/learner-risk');
test('returns risk level and actionable reasons',()=>{assert.deepEqual(assessLearnerRisk({completionPercentage:20,daysSinceActivity:10,overdueAssignments:0}),{level:'HIGH',reasons:['LOW_COMPLETION','INACTIVE']}); assert.equal(assessLearnerRisk({completionPercentage:80,daysSinceActivity:1}).level,'LOW');});
test('rejects out-of-range metrics',()=>{assert.throws(()=>assessLearnerRisk({completionPercentage:101,daysSinceActivity:0}));});
