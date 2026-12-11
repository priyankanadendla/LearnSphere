'use strict';
function checkCertificateValidity(certificate, now=new Date()) {
 if(!certificate||typeof certificate!=='object') return {valid:false,reason:'certificate is required'};
 if(!(now instanceof Date)||!Number.isFinite(now.getTime())) throw new TypeError('now must be a valid Date');
 if(certificate.revoked===true) return {valid:false,reason:'certificate has been revoked'};
 if(!certificate.expiresAt) return {valid:true,reason:null};
 const expiry=new Date(certificate.expiresAt);
 if(!Number.isFinite(expiry.getTime())) return {valid:false,reason:'expiration date is invalid'};
 if(now>expiry) return {valid:false,reason:'certificate has expired'};
 return {valid:true,reason:null};
}
module.exports={checkCertificateValidity};