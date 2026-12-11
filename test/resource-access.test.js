'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {canAccessResource}=require('../lib/resource-access');
test('grants public and enrolled resource access',()=>{assert.equal(canAccessResource({visibility:'PUBLIC'}).allowed,true); assert.equal(canAccessResource({visibility:'ENROLLED',isEnrolled:true}).allowed,true);});
test('blocks unpublished and restricted resources',()=>{assert.equal(canAccessResource({visibility:'PUBLIC',isPublished:false}).reason,'NOT_PUBLISHED'); assert.equal(canAccessResource({visibility:'INSTRUCTOR'}).allowed,false);});
