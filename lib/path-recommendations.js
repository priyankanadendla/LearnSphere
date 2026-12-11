'use strict';
function recommendNextTopics(topics, completedIds = [], limit = 3) {
  if (!Array.isArray(topics) || !Array.isArray(completedIds) || !Number.isInteger(limit) || limit < 0) throw new TypeError('Invalid recommendation inputs');
  const completed = new Set(completedIds);
  const eligible = topics.filter(topic => topic && typeof topic.id === 'string' && !completed.has(topic.id) && (topic.prerequisites || []).every(id => completed.has(id)));
  return eligible.sort((a,b) => (b.priority || 0) - (a.priority || 0) || a.id.localeCompare(b.id)).slice(0, limit);
}
module.exports = { recommendNextTopics };
