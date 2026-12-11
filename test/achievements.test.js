'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {getCourseAchievements}=require('../lib/achievements');
test('awards all newly reached course milestones',()=>{assert.deepEqual(getCourseAchievements(5).map(a=>a.id),['FIRST_COURSE','FIVE_COURSES']);});
test('does not re-award existing milestones',()=>{assert.deepEqual(getCourseAchievements(10,['FIRST_COURSE','FIVE_COURSES','TEN_COURSES']),[]);});
