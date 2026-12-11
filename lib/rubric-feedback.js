'use strict';
function buildRubricFeedback(criteria, scores) {
  if (!Array.isArray(criteria) || !scores || typeof scores !== 'object' || Array.isArray(scores)) throw new TypeError('Criteria and score map are required');
  const feedback = criteria.map(item => {
    if (!item || typeof item.id !== 'string' || typeof item.label !== 'string') throw new TypeError('Each criterion needs an id and label');
    const score = scores[item.id];
    if (!Number.isFinite(score) || score < 0 || score > 100) throw new RangeError('Each criterion score must be between 0 and 100');
    return { criterionId: item.id, criterion: item.label, score, outcome: score >= 80 ? 'STRONG' : score >= 50 ? 'DEVELOPING' : 'NEEDS_IMPROVEMENT' };
  });
  return { feedback, averageScore: feedback.length ? Math.round(feedback.reduce((sum, item) => sum + item.score, 0) / feedback.length * 100) / 100 : 0 };
}
module.exports = { buildRubricFeedback };
