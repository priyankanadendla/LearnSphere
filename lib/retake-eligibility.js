'use strict';
function evaluateRetakeEligibility({ attemptsUsed, maxAttempts, passingScore, latestScore, cooldownComplete = true }) {
  if (![attemptsUsed, maxAttempts, passingScore, latestScore].every(Number.isFinite) || attemptsUsed < 0 || maxAttempts < 1 || passingScore < 0 || passingScore > 100 || latestScore < 0 || latestScore > 100) throw new TypeError('Invalid retake policy values');
  const reasons = [];
  if (latestScore >= passingScore) reasons.push('ALREADY_PASSED');
  if (attemptsUsed >= maxAttempts) reasons.push('ATTEMPT_LIMIT_REACHED');
  if (!cooldownComplete) reasons.push('COOLDOWN_ACTIVE');
  return { eligible: reasons.length === 0, remainingAttempts: Math.max(0, maxAttempts - attemptsUsed), reasons };
}
module.exports = { evaluateRetakeEligibility };
