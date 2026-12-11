'use strict';
function checkAttemptLimit(maxAttempts, attemptsUsed) {
 if(!Number.isInteger(maxAttempts)||maxAttempts<1||!Number.isInteger(attemptsUsed)||attemptsUsed<0) throw new RangeError('attempt counts must be valid non-negative integers and limit must be positive');
 const remaining=Math.max(0,maxAttempts-attemptsUsed);
 return {allowed:remaining>0,remaining,limit:maxAttempts,used:attemptsUsed};
}
module.exports={checkAttemptLimit};