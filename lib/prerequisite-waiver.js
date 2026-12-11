'use strict';
function evaluatePrerequisiteWaiver({ prerequisiteIds, completedIds = [], reason, minimumReasonLength = 20 }) {
  if (!Array.isArray(prerequisiteIds) || !Array.isArray(completedIds) || typeof reason !== 'string' || !Number.isInteger(minimumReasonLength) || minimumReasonLength < 1) throw new TypeError('Invalid waiver request');
  const completed = new Set(completedIds);
  const outstanding = [...new Set(prerequisiteIds)].filter(id => !completed.has(id));
  const validReason = reason.trim().length >= minimumReasonLength;
  return { eligibleForReview: outstanding.length > 0 && validReason, outstandingPrerequisites: outstanding, validReason, reason: outstanding.length === 0 ? 'ALL_PREREQUISITES_COMPLETED' : validReason ? 'READY_FOR_REVIEW' : 'REASON_TOO_SHORT' };
}
module.exports = { evaluatePrerequisiteWaiver };
