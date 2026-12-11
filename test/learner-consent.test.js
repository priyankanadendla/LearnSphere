'use strict';const test=require('node:test');const assert=require('node:assert/strict');const {updateConsent,hasConsent}=require('../lib/learner-consent');
test('updates consent immutably',()=>{const old={email:true};const next=updateConsent(old,'sms',false);assert.deepEqual(next,{email:true,sms:false});assert.deepEqual(old,{email:true});});
test('rejects unknown consent categories',()=>assert.throws(()=>updateConsent({},'unknown',true),RangeError));
test('checks explicit consent only',()=>{assert.equal(hasConsent({analytics:true},'analytics'),true);assert.equal(hasConsent({},'analytics'),false);});
