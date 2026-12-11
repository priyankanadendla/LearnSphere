'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {recordWaiverEvent,sortWaiverHistory}=require('../lib/waiver-audit');
test('records normalized waiver events',()=>assert.deepEqual(recordWaiverEvent({id:7},'instructor','approved','2026-01-01'),{waiverId:'7',actor:'instructor',action:'approved',at:'2026-01-01'}));
test('requires event identity',()=>assert.throws(()=>recordWaiverEvent({},'a','approved'),TypeError));
test('sorts history chronologically without mutating input',()=>{const a=[{at:'2026-02-01'},{at:'2026-01-01'}];assert.equal(sortWaiverHistory(a)[0].at,'2026-01-01');assert.equal(a[0].at,'2026-02-01');});
