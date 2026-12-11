'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {createNote,updateNote}=require('../lib/course-notes');
test('creates normalized note records',()=>assert.deepEqual(createNote({courseId:1,learnerId:2,text:' hello '},()=> 'n1',()=> 'time'),{id:'n1',courseId:'1',learnerId:'2',text:'hello',createdAt:'time',updatedAt:'time'}));
test('rejects empty note text',()=>assert.throws(()=>createNote({courseId:1,learnerId:2,text:'  '}),TypeError));
test('updates note without mutating original',()=>{const old={text:'old'};const next=updateNote(old,' new ',()=> 'later');assert.equal(next.text,'new');assert.equal(old.text,'old');assert.equal(next.updatedAt,'later');});
