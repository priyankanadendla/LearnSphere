'use strict';
const test=require('node:test');const assert=require('node:assert/strict');
const {checkCertificateValidity}=require('../lib/certificate-expiry');
const now=new Date('2026-12-11T10:00:00Z');
test('accepts a certificate before its expiry',()=>assert.equal(checkCertificateValidity({expiresAt:'2027-01-01'},now).valid,true));
test('rejects expired and revoked certificates',()=>{assert.equal(checkCertificateValidity({expiresAt:'2026-01-01'},now).valid,false);assert.equal(checkCertificateValidity({revoked:true},now).valid,false);});
test('accepts certificates without an expiry date',()=>assert.equal(checkCertificateValidity({},now).valid,true));