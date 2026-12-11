'use strict';
function calculateLatePenalty(score, submittedAt, dueAt, penaltyPercentPerDay = 10, maxPenaltyPercent = 100) {
  if (![score, penaltyPercentPerDay, maxPenaltyPercent].every(Number.isFinite) || score < 0 || score > 100 || penaltyPercentPerDay < 0 || maxPenaltyPercent < 0 || maxPenaltyPercent > 100) throw new TypeError('Invalid score or penalty configuration');
  const submitted = new Date(submittedAt), due = new Date(dueAt);
  if (!Number.isFinite(submitted.getTime()) || !Number.isFinite(due.getTime())) throw new TypeError('Valid submission and due dates are required');
  const lateDays = Math.max(0, Math.ceil((submitted - due) / 86400000));
  const penaltyPercent = Math.min(maxPenaltyPercent, lateDays * penaltyPercentPerDay);
  return { lateDays, penaltyPercent, finalScore: Math.max(0, Math.round(score * (1 - penaltyPercent / 100) * 100) / 100) };
}
module.exports = { calculateLatePenalty };
