'use strict';
function evaluateFeedbackResponse(submittedAt, respondedAt, targetHours = 48) {
  const submitted = new Date(submittedAt);
  const responded = respondedAt == null ? null : new Date(respondedAt);
  if (!Number.isFinite(submitted.getTime()) || (responded && !Number.isFinite(responded.getTime()))) throw new TypeError('Valid timestamps are required');
  if (!Number.isFinite(targetHours) || targetHours < 0) throw new TypeError('Target hours must be non-negative');
  if (responded && responded < submitted) throw new RangeError('Response cannot precede submission');
  const elapsedHours = ((responded || new Date()).getTime() - submitted.getTime()) / 3600000;
  return { responded: Boolean(responded), elapsedHours, targetHours, status: responded ? (elapsedHours <= targetHours ? 'WITHIN_TARGET' : 'BREACHED') : (elapsedHours <= targetHours ? 'PENDING' : 'OVERDUE') };
}
module.exports = { evaluateFeedbackResponse };
