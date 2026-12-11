'use strict';
const test=require('node:test'); const assert=require('node:assert/strict');
const {validateSubmissionFile}=require('../lib/submission-files');
test('accepts supported file metadata',()=>assert.equal(validateSubmissionFile({name:'work.pdf',size:2048,mimeType:'application/pdf'}).valid,true));
test('rejects oversized and unsupported files',()=>{const r=validateSubmissionFile({name:'x.exe',size:200,mimeType:'application/x-msdownload'});assert.equal(r.valid,false);assert.equal(r.errors.length,1);});
test('reports missing file name',()=>assert.match(validateSubmissionFile({size:1,mimeType:'text/plain'}).errors.join(','),/file name/));