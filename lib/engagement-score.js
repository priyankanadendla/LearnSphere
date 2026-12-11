'use strict';
function calculateEngagementScore({ lessonsCompleted = 0, discussionsPosted = 0, assessmentsAttempted = 0, activeDays = 0 }) {
  const values = { lessonsCompleted, discussionsPosted, assessmentsAttempted, activeDays };
  if (Object.values(values).some(value => !Number.isFinite(value) || value < 0)) throw new TypeError('Engagement inputs must be non-negative numbers');
  const components = { lessons:Math.min(40,lessonsCompleted*4), discussions:Math.min(20,discussionsPosted*2), assessments:Math.min(25,assessmentsAttempted*5), consistency:Math.min(15,activeDays) };
  const score = Object.values(components).reduce((sum,value)=>sum+value,0);
  return { score, components, level:score>=70?'HIGH':score>=35?'MODERATE':'LOW' };
}
module.exports = { calculateEngagementScore };
