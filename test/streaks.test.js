'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {calculateLearningStreak}=require('../lib/streaks');
test('calculates current and longest consecutive streaks',()=>assert.deepEqual(calculateLearningStreak(['2026-12-09','2026-12-10','2026-12-11','2026-12-01','2026-12-02'],'2026-12-11'),{currentStreak:3,longestStreak:3,activeDays:5}));
test('returns zero current streak when today has no activity',()=>assert.equal(calculateLearningStreak(['2026-12-10'],'2026-12-11').currentStreak,0));
test('rejects malformed activity dates',()=>assert.throws(()=>calculateLearningStreak(['yesterday'],'2026-12-11'),TypeError));
