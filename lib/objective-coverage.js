'use strict';

function calculateObjectiveCoverage(objectives, completedObjectiveIds = []) {
  if (!Array.isArray(objectives) || !Array.isArray(completedObjectiveIds)) throw new TypeError('Objectives and completions must be arrays');
  const ids = objectives.map(item => item && item.id);
  if (ids.some(id => typeof id !== 'string' || !id.trim())) throw new TypeError('Every objective needs a non-empty string id');
  if (new Set(ids).size !== ids.length) throw new TypeError('Objective ids must be unique');
  const completed = new Set(completedObjectiveIds);
  const coveredIds = ids.filter(id => completed.has(id));
  const total = ids.length;
  return { total, covered: coveredIds.length, uncovered: total - coveredIds.length, percentage: total ? Math.round(coveredIds.length / total * 100) : 0, coveredIds };
}

module.exports = { calculateObjectiveCoverage };
