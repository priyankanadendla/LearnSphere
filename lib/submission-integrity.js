'use strict';
function validateSubmissionIntegrity({ submissionId, learnerId, assignmentId, submittedAt, checksum }) {
  const errors = [];
  for (const [field,value] of Object.entries({submissionId,learnerId,assignmentId,checksum})) if (typeof value !== 'string' || !value.trim()) errors.push(field.toUpperCase()+'_REQUIRED');
  const date = new Date(submittedAt);
  if (!Number.isFinite(date.getTime())) errors.push('INVALID_SUBMITTED_AT');
  return { valid:errors.length===0, errors, normalized:errors.length===0 ? {submissionId:submissionId.trim(),learnerId:learnerId.trim(),assignmentId:assignmentId.trim(),submittedAt:date.toISOString(),checksum:checksum.trim()} : null };
}
module.exports = { validateSubmissionIntegrity };
