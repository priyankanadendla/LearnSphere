'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {getNotificationRetryDelay}=require('../lib/notification-retry');
test('uses exponential retry delays with a cap',()=>{assert.equal(getNotificationRetryDelay(1),1000);assert.equal(getNotificationRetryDelay(3),4000);assert.equal(getNotificationRetryDelay(6),null);});
test('supports custom retry policy',()=>assert.equal(getNotificationRetryDelay(3,{baseDelayMs:500,maxDelayMs:1200,maxAttempts:4}),1200));
test('rejects invalid attempt values',()=>assert.throws(()=>getNotificationRetryDelay(0),RangeError));