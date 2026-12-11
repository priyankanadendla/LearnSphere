'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {groupLearnersByCohort}=require('../lib/cohorts');
test('groups learner ids by cohort',()=>assert.deepEqual(groupLearnersByCohort([{id:'s1',cohort:'2027-A'},{id:'s2',cohort:'2027-B'},{id:'s3',cohort:'2027-A'}]),{'2027-A':['s1','s3'],'2027-B':['s2']}));
test('returns empty groups for no learners',()=>assert.deepEqual(groupLearnersByCohort([]),{}));
test('rejects learners without cohort names',()=>assert.throws(()=>groupLearnersByCohort([{id:'s1',cohort:' '}]),TypeError));
