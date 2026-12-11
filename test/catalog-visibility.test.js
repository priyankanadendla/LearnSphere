'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {isVisible,visibleCourses}=require('../lib/catalog-visibility');
test('hides drafts by default',()=>assert.equal(isVisible({status:'DRAFT'}),false));
test('hides archived courses',()=>assert.equal(isVisible({status:'PUBLISHED',archived:true}),false));
test('filters future publication dates',()=>assert.equal(isVisible({status:'PUBLISHED',publishAt:'2027-01-01'},{now:new Date('2026-01-01')}),false));
test('returns visible courses',()=>assert.equal(visibleCourses([{status:'PUBLISHED'},{status:'DRAFT'}]).length,1));
