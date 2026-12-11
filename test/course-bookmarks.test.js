'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {addBookmark,removeBookmark,isBookmarked}=require('../lib/course-bookmarks');
test('adds bookmarks without duplicates',()=>assert.deepEqual(addBookmark(['c1'],'c1'),['c1']));
test('removes matching bookmark',()=>assert.deepEqual(removeBookmark(['c1','c2'],'c1'),['c2']));
test('checks bookmark membership',()=>assert.equal(isBookmarked(['c1'],'c1'),true));
