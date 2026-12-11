'use strict';
const crypto = require('node:crypto');
function createCertificateCode({ learnerId, courseId, issuedAt }) {
  for (const [key, value] of Object.entries({ learnerId, courseId, issuedAt })) {
    if (typeof value !== 'string' || !value.trim()) throw new TypeError(key + ' is required');
  }
  if (!Number.isFinite(Date.parse(issuedAt))) throw new TypeError('issuedAt must be a valid date');
  const source = [learnerId.trim(), courseId.trim(), new Date(issuedAt).toISOString()].join('|');
  return 'LS-' + crypto.createHash('sha256').update(source).digest('hex').slice(0, 12).toUpperCase();
}
module.exports = { createCertificateCode };
