'use strict';
function assessLearnerRisk({ completionPercentage, daysSinceActivity, overdueAssignments = 0 }) {
  if (![completionPercentage, daysSinceActivity, overdueAssignments].every(Number.isFinite) || completionPercentage < 0 || completionPercentage > 100 || daysSinceActivity < 0 || overdueAssignments < 0) throw new TypeError('Risk inputs must be valid non-negative values and completion must be 0-100');
  const reasons = [];
  if (completionPercentage < 30) reasons.push('LOW_COMPLETION');
  if (daysSinceActivity >= 7) reasons.push('INACTIVE');
  if (overdueAssignments >= 2) reasons.push('MULTIPLE_OVERDUE_ASSIGNMENTS');
  return { level: reasons.length >= 2 ? 'HIGH' : reasons.length === 1 ? 'MODERATE' : 'LOW', reasons };
}
module.exports = { assessLearnerRisk };
