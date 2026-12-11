'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {canPublishResults}=require('../lib/result-publishing');
const now=new Date('2026-12-10T12:00:00Z');
test('allows publishing after assessment ends',()=>assert.equal(canPublishResults({endsAt:'2026-12-10T11:00:00Z'},now).allowed,true));
test('blocks early and duplicate publication',()=>{assert.equal(canPublishResults({endsAt:'2026-12-10T13:00:00Z'},now).allowed,false);assert.equal(canPublishResults({endsAt:'2026-12-10T10:00:00Z',resultsPublished:true},now).allowed,false);});
test('rejects missing end date',()=>assert.equal(canPublishResults({},now).allowed,false));