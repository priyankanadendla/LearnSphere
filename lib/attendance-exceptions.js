'use strict';
const TYPES = new Set(['SICK_LEAVE','APPROVED_LEAVE','UNEXCUSED','TECHNICAL_ISSUE']);
function classifyAttendanceException(reason, approved = false) {
  if (typeof reason !== 'string' || !TYPES.has(reason)) throw new TypeError('Unsupported attendance exception');
  if (typeof approved !== 'boolean') throw new TypeError('Approval flag must be boolean');
  const excused = approved && reason !== 'UNEXCUSED';
  return { reason, approved, excused, attendanceStatus: excused ? 'EXCUSED' : reason === 'UNEXCUSED' ? 'ABSENT' : 'PENDING_REVIEW' };
}
module.exports = { classifyAttendanceException };
