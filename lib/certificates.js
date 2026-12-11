'use strict';
function getCertificateEligibility({ courseCompleted, assessmentScore, passingScore = 60, attendancePercentage = 0, minimumAttendance = 75 }) {
  if (typeof courseCompleted !== 'boolean') throw new TypeError('courseCompleted must be boolean');
  for (const [name, value] of Object.entries({ assessmentScore, passingScore, attendancePercentage, minimumAttendance })) {
    if (!Number.isFinite(value) || value < 0 || value > 100) throw new RangeError(name + ' must be between 0 and 100');
  }
  const reasons = [];
  if (!courseCompleted) reasons.push('Course is not completed');
  if (assessmentScore < passingScore) reasons.push('Passing score not achieved');
  if (attendancePercentage < minimumAttendance) reasons.push('Minimum attendance not met');
  return { eligible: reasons.length === 0, reasons };
}
module.exports = { getCertificateEligibility };
