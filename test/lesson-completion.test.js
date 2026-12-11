'use strict';
const test = require('node:test'); const assert = require('node:assert/strict');
const { isLessonComplete } = require('../lib/lesson-completion');
test('requires watched minutes and required assessment',()=> {
 assert.equal(isLessonComplete({requiredMinutes:10,watchedMinutes:10,assessmentRequired:true,assessmentPassed:false}),false);
 assert.equal(isLessonComplete({requiredMinutes:10,watchedMinutes:12,assessmentRequired:true,assessmentPassed:true}),true);
});
test('allows lessons without assessments',()=>assert.equal(isLessonComplete({requiredMinutes:5,watchedMinutes:5}),true));
test('rejects invalid progress values',()=>assert.equal(isLessonComplete({requiredMinutes:-1,watchedMinutes:5}),false));