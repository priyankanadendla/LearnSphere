'use strict';
function calculateGoalProgress(goal) {
 if(!goal||typeof goal!=='object') throw new TypeError('goal is required');
 const target=Number(goal.target);const current=Number(goal.current);
 if(!Number.isFinite(target)||target<=0||!Number.isFinite(current)||current<0) throw new RangeError('goal target and current values are invalid');
 const percentage=Math.min(100,Number((current/target*100).toFixed(2)));
 return {current,target,percentage,completed:current>=target,remaining:Math.max(0,target-current)};
}
module.exports={calculateGoalProgress};