'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {evaluateExtensionRequest}=require('../lib/extensions');
test('approves a valid extension request',()=>assert.deepEqual(evaluateExtensionRequest({currentDueDate:'2026-12-10',requestedDueDate:'2026-12-15',reason:'Medical appointment'}),{approved:true,extensionDays:5,errors:[]}));
test('rejects extensions beyond the configured limit',()=>assert.equal(evaluateExtensionRequest({currentDueDate:'2026-12-10',requestedDueDate:'2026-12-30',reason:'Need more time'}).approved,false));
test('requires a reason and a later date',()=>assert.equal(evaluateExtensionRequest({currentDueDate:'2026-12-10',requestedDueDate:'2026-12-10',reason:' '}).errors.length,2));
