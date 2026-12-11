'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {validateLessonResource}=require('../lib/resources');
test('accepts a valid lesson resource',()=>assert.deepEqual(validateLessonResource({title:'Intro video',url:'https://example.com/video',type:'VIDEO'}),{valid:true,errors:[]}));
test('rejects unsafe protocols',()=>assert.equal(validateLessonResource({title:'Bad',url:'javascript:alert(1)',type:'LINK'}).valid,false));
test('rejects unsupported resource types',()=>assert.equal(validateLessonResource({title:'Doc',url:'https://example.com',type:'IMAGE'}).valid,false));
