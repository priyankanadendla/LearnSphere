'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {filterNotificationChannels}=require('../lib/notification-preferences');
test('selects channels enabled for a notification type',()=>assert.deepEqual(filterNotificationChannels({email:{assessmentReminder:true},inApp:true,sms:false},'assessmentReminder'),['email','inApp']));
test('returns no channels when preferences disable delivery',()=>assert.deepEqual(filterNotificationChannels({email:false,inApp:false,sms:false},'courseUpdate'),[]));
test('rejects unknown channels',()=>assert.throws(()=>filterNotificationChannels({},'x',['push']),TypeError));
