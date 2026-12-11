'use strict';
function calculateRubricScore(criteria) {
  if (!Array.isArray(criteria) || criteria.length === 0) throw new TypeError('criteria must be a non-empty array');
  let weighted = 0, totalWeight = 0;
  for (const item of criteria) {
    if (!item || !Number.isFinite(item.score) || item.score < 0 || item.score > 100 || !Number.isFinite(item.weight) || item.weight <= 0) throw new RangeError('Each criterion needs score 0-100 and positive weight');
    weighted += item.score * item.weight; totalWeight += item.weight;
  }
  return { score: Math.round(weighted / totalWeight * 100) / 100, totalWeight };
}
module.exports = { calculateRubricScore };
