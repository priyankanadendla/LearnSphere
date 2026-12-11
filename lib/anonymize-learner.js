'use strict';
const SENSITIVE_KEYS = new Set(['name','email','phone','address','dateOfBirth','studentId']);
function anonymizeLearnerRecord(record, replacement = '[REDACTED]') {
  if (!record || typeof record !== 'object' || Array.isArray(record)) throw new TypeError('Learner record must be an object');
  if (typeof replacement !== 'string' || !replacement) throw new TypeError('Replacement must be a non-empty string');
  const result = { ...record };
  for (const key of SENSITIVE_KEYS) if (Object.prototype.hasOwnProperty.call(result, key)) result[key] = replacement;
  return result;
}
module.exports = { anonymizeLearnerRecord };
