'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {sortCourses}=require('../lib/course-sort');
test('sorts courses by title without mutating input',()=>{const rows=[{title:'Z'},{title:'A'}];assert.deepEqual(sortCourses(rows).map(x=>x.title),['A','Z']);assert.equal(rows[0].title,'Z');});
test('supports descending numeric sort',()=>assert.deepEqual(sortCourses([{rating:2},{rating:5}],'rating','desc').map(x=>x.rating),[5,2]));
test('rejects unsupported sort fields',()=>assert.throws(()=>sortCourses([],'unknown'),RangeError));