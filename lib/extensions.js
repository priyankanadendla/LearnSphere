'use strict';
function evaluateExtensionRequest({ currentDueDate, requestedDueDate, reason, maxExtensionDays=14 }) {
  const current=Date.parse(currentDueDate), requested=Date.parse(requestedDueDate);
  if(!Number.isFinite(current)||!Number.isFinite(requested)||!Number.isInteger(maxExtensionDays)||maxExtensionDays<0) throw new TypeError('Valid dates and non-negative maxExtensionDays are required');
  const reasonText=typeof reason==='string'?reason.trim():'';
  const days=Math.ceil((requested-current)/86400000);
  const errors=[];
  if(!reasonText) errors.push('A reason is required');
  if(days<=0) errors.push('Requested due date must be later');
  if(days>maxExtensionDays) errors.push('Requested extension exceeds the allowed limit');
  return {approved:errors.length===0,extensionDays:Math.max(0,days),errors};
}
module.exports={evaluateExtensionRequest};
