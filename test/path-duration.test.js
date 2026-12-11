'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {estimateLearningPathDuration}=require('../lib/path-duration');
test('totals lesson duration and estimated hours',()=>assert.deepEqual(estimateLearningPathDuration([{durationMinutes:30},{durationMinutes:90}]),{lessonCount:2,totalMinutes:120,estimatedHours:2,invalidLessonIndexes:[]}));
test('reports invalid lesson durations',()=>assert.deepEqual(estimateLearningPathDuration([{durationMinutes:-1},{}]).invalidLessonIndexes,[0,1]));
test('rejects non-array lessons',()=>assert.throws(()=>estimateLearningPathDuration(null),TypeError));