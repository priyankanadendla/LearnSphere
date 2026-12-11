'use strict';
function normalizeAnswer(value, { caseSensitive = false, trim = true } = {}) {
  if (typeof value !== 'string' && typeof value !== 'number' && typeof value !== 'boolean') throw new TypeError('Answer must be a string, number, or boolean');
  let normalized = String(value);
  if (trim) normalized = normalized.trim();
  if (!caseSensitive) normalized = normalized.toLocaleLowerCase();
  return normalized;
}
function answersMatch(submitted, expected, options) {
  return normalizeAnswer(submitted, options) === normalizeAnswer(expected, options);
}
module.exports = { normalizeAnswer, answersMatch };
