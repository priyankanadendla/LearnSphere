'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {calculateCourseProgress}=require('../lib/course-progress');
test('calculates progress across modules',()=>assert.deepEqual(calculateCourseProgress([{completed:true},{completed:false},{completed:true}]),{totalModules:3,completedModules:2,remainingModules:1,percentage:67,isComplete:false}));
test('empty course is not marked complete',()=>assert.equal(calculateCourseProgress([]).isComplete,false));
test('rejects malformed module state',()=>assert.throws(()=>calculateCourseProgress([{completed:1}]),TypeError));
