'use strict';
function summarizeFeedbackSentiment(entries) {
  if (!Array.isArray(entries)) throw new TypeError('Feedback entries must be an array');
  const counts = { POSITIVE:0, NEUTRAL:0, NEGATIVE:0 };
  for (const entry of entries) {
    if (!entry || !Object.prototype.hasOwnProperty.call(counts, entry.sentiment)) throw new TypeError('Unsupported feedback sentiment');
    counts[entry.sentiment]++;
  }
  const total = entries.length;
  return { total, counts, positiveRate: total ? Math.round(counts.POSITIVE / total * 100) : 0, negativeRate: total ? Math.round(counts.NEGATIVE / total * 100) : 0 };
}
module.exports = { summarizeFeedbackSentiment };
