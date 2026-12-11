'use strict';
function calculateAssessmentDuration(baseMinutes, extraTimePercent = 0, maximumMinutes = 600) {
  if (![baseMinutes,extraTimePercent,maximumMinutes].every(Number.isFinite) || baseMinutes <= 0 || extraTimePercent < 0 || maximumMinutes <= 0) throw new TypeError('Invalid assessment duration settings');
  const requested = Math.ceil(baseMinutes * (1 + extraTimePercent / 100));
  return { baseMinutes, extraTimePercent, requestedMinutes:requested, durationMinutes:Math.min(requested,maximumMinutes), capped:requested > maximumMinutes };
}
module.exports = { calculateAssessmentDuration };
