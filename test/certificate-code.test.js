'use strict';
const test=require('node:test'); const assert=require('node:assert/strict'); const {createCertificateCode}=require('../lib/certificate-code');
test('creates a stable verification code for the same certificate',()=>{const input={learnerId:'s1',courseId:'c1',issuedAt:'2026-12-11'};assert.equal(createCertificateCode(input),createCertificateCode(input));});
test('creates different codes for different learners',()=>assert.notEqual(createCertificateCode({learnerId:'s1',courseId:'c1',issuedAt:'2026-12-11'}),createCertificateCode({learnerId:'s2',courseId:'c1',issuedAt:'2026-12-11'})));
test('rejects missing identifiers and invalid dates',()=>{assert.throws(()=>createCertificateCode({learnerId:'',courseId:'c1',issuedAt:'2026-12-11'}),TypeError);assert.throws(()=>createCertificateCode({learnerId:'s1',courseId:'c1',issuedAt:'bad'}),TypeError);});
