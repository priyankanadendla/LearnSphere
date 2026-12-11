'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {scoreProfileCompleteness}=require('../lib/profile-completeness');
test('scores completed profile fields',()=>assert.deepEqual(scoreProfileCompleteness({name:'A',email:'a@b.com'},['name','email','timezone']),{completed:2,total:3,percentage:66.67,missing:['timezone']}));
test('treats whitespace as missing',()=>assert.deepEqual(scoreProfileCompleteness({name:' '},['name']).missing,['name']));
test('requires a non-empty field list',()=>assert.throws(()=>scoreProfileCompleteness({},[]),TypeError));