'use strict';
const CONSENT_TYPES=new Set(['email','sms','analytics','personalization']);
function updateConsent(current={},type,granted) { if(!CONSENT_TYPES.has(type)) throw new RangeError('unsupported consent type'); if(typeof granted!=='boolean') throw new TypeError('granted must be boolean'); return {...current,[type]:granted}; }
function hasConsent(consents={},type) { return CONSENT_TYPES.has(type) && consents[type]===true; }
module.exports={CONSENT_TYPES,updateConsent,hasConsent};
