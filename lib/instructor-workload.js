'use strict';
function calculateInstructorWorkload(assignments = []) {
 if (!Array.isArray(assignments)) throw new TypeError('assignments must be an array');
 const totals=new Map();
 for(const item of assignments) {
  if(!item||typeof item.instructorId!=='string'||!item.instructorId.trim()) continue;
  const hours=Number(item.hours);
  if(!Number.isFinite(hours)||hours<0) continue;
  totals.set(item.instructorId,(totals.get(item.instructorId)||0)+hours);
 }
 return Array.from(totals,([instructorId,totalHours])=>({instructorId,totalHours:Number(totalHours.toFixed(2))})).sort((a,b)=>a.instructorId.localeCompare(b.instructorId));
}
module.exports={calculateInstructorWorkload};