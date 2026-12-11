'use strict';
function getNotificationRetryDelay(attempt, options = {}) {
 const maxAttempts=Number.isInteger(options.maxAttempts)?options.maxAttempts:5;
 const baseDelayMs=Number.isFinite(options.baseDelayMs)?options.baseDelayMs:1000;
 const maxDelayMs=Number.isFinite(options.maxDelayMs)?options.maxDelayMs:30000;
 if(!Number.isInteger(attempt)||attempt<1) throw new RangeError('attempt must be a positive integer');
 if(attempt>maxAttempts) return null;
 if(baseDelayMs<0||maxDelayMs<0) throw new RangeError('delay values cannot be negative');
 return Math.min(baseDelayMs*2**(attempt-1),maxDelayMs);
}
module.exports={getNotificationRetryDelay};