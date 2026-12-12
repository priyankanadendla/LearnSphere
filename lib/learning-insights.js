'use strict';

/**
 * Deterministic learning-insight calculations for reporting services.
 * All functions consume caller-supplied records; this module never fabricates
 * learner activity or fills missing observations with synthetic values.
 */

function requireArray(value, name) {
  if (!Array.isArray(value)) throw new TypeError(name + ' must be an array');
  return value;
}

function finiteNumber(value, name) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new TypeError(name + ' must be finite');
  return number;
}

function dateValue(value, name) {
  const date = value instanceof Date ? new Date(value.getTime()) : new Date(value);
  if (Number.isNaN(date.getTime())) throw new TypeError(name + ' must be a valid date');
  return date;
}

function percentage(numerator, denominator, precision = 2) {
  if (denominator === 0) return null;
  const factor = 10 ** precision;
  return Math.round((numerator / denominator) * 100 * factor) / factor;
}

function groupBy(records, keySelector) {
  const groups = new Map();
  for (const record of records) {
    const key = keySelector(record);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(record);
  }
  return groups;
}

function summarizeCompletion(records, options = {}) {
  requireArray(records, 'records');
  const field = options.field || 'completionPercentage';
  const values = records.map((record, index) => {
    const value = finiteNumber(record[field], field + ' at index ' + index);
    if (value < 0 || value > 100) throw new RangeError(field + ' must be between 0 and 100');
    return value;
  });
  const completed = values.filter(value => value >= (options.completionThreshold ?? 100)).length;
  const average = values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
  return {
    learnerCount: values.length,
    completedCount: completed,
    incompleteCount: values.length - completed,
    completionRate: percentage(completed, values.length),
    averageCompletion: average === null ? null : Math.round(average * 100) / 100,
    minimumCompletion: values.length ? Math.min(...values) : null,
    maximumCompletion: values.length ? Math.max(...values) : null
  };
}

function summarizeAssessmentAttempts(attempts) {
  requireArray(attempts, 'attempts');
  const normalized = attempts.map((attempt, index) => {
    const score = finiteNumber(attempt.score, 'score at index ' + index);
    const maximum = finiteNumber(attempt.maximumScore, 'maximumScore at index ' + index);
    if (maximum <= 0 || score < 0 || score > maximum) throw new RangeError('Attempt score is outside its valid range');
    return { ...attempt, score, maximum, rate: score / maximum * 100 };
  });
  const rates = normalized.map(item => item.rate);
  const passed = normalized.filter(item => item.passed === true || (item.passed == null && item.rate >= 40)).length;
  const average = rates.length ? rates.reduce((sum, value) => sum + value, 0) / rates.length : null;
  const sorted = [...rates].sort((a, b) => a - b);
  const median = sorted.length
    ? sorted.length % 2 ? sorted[(sorted.length - 1) / 2] : (sorted[sorted.length / 2 - 1] + sorted[sorted.length / 2]) / 2
    : null;
  return {
    attemptCount: normalized.length,
    passedCount: passed,
    failedCount: normalized.length - passed,
    passRate: percentage(passed, normalized.length),
    averageScorePercentage: average === null ? null : Math.round(average * 100) / 100,
    medianScorePercentage: median === null ? null : Math.round(median * 100) / 100,
    highestScorePercentage: rates.length ? Math.max(...rates) : null,
    lowestScorePercentage: rates.length ? Math.min(...rates) : null
  };
}

function summarizeByDimension(records, dimension, metric) {
  requireArray(records, 'records');
  if (typeof dimension !== 'string' || !dimension) throw new TypeError('dimension is required');
  if (typeof metric !== 'string' || !metric) throw new TypeError('metric is required');
  const groups = groupBy(records, record => {
    const value = record[dimension];
    return value == null || value === '' ? '(unassigned)' : String(value);
  });
  return [...groups.entries()].map(([key, items]) => {
    const values = items.map((item, index) => finiteNumber(item[metric], metric + ' in group ' + key + ' at index ' + index));
    const total = values.reduce((sum, value) => sum + value, 0);
    return {
      dimension: key,
      recordCount: items.length,
      total: Math.round(total * 100) / 100,
      average: Math.round((total / values.length) * 100) / 100,
      minimum: Math.min(...values),
      maximum: Math.max(...values)
    };
  }).sort((left, right) => right.total - left.total || left.dimension.localeCompare(right.dimension));
}

function buildActivityTimeline(events, options = {}) {
  requireArray(events, 'events');
  const dateField = options.dateField || 'occurredAt';
  const interval = options.interval || 'day';
  if (!['day', 'week', 'month'].includes(interval)) throw new RangeError('interval must be day, week, or month');
  const buckets = new Map();
  for (const event of events) {
    const date = dateValue(event[dateField], dateField);
    let key;
    if (interval === 'month') {
      key = date.getUTCFullYear() + '-' + String(date.getUTCMonth() + 1).padStart(2, '0');
    } else if (interval === 'week') {
      const start = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
      const day = (start.getUTCDay() + 6) % 7;
      start.setUTCDate(start.getUTCDate() - day);
      key = start.toISOString().slice(0, 10);
    } else {
      key = date.toISOString().slice(0, 10);
    }
    buckets.set(key, (buckets.get(key) || 0) + 1);
  }
  return [...buckets.entries()].sort(([a], [b]) => a.localeCompare(b))
    .map(([period, eventCount]) => ({ period, eventCount }));
}

function calculateLearningFunnel(cohorts) {
  requireArray(cohorts, 'cohorts');
  const stages = ['enrolled', 'started', 'active', 'completed'];
  const totals = Object.fromEntries(stages.map(stage => [stage, 0]));
  for (const cohort of cohorts) {
    for (const stage of stages) {
      const count = finiteNumber(cohort[stage] ?? 0, stage);
      if (!Number.isInteger(count) || count < 0) throw new RangeError(stage + ' must be a non-negative integer');
      totals[stage] += count;
    }
  }
  const steps = stages.map((stage, index) => ({
    stage,
    learners: totals[stage],
    conversionFromPrevious: index === 0 ? null : percentage(totals[stage], totals[stages[index - 1]])
  }));
  return {
    stages: steps,
    overallCompletionRate: percentage(totals.completed, totals.enrolled),
    activationRate: percentage(totals.started, totals.enrolled)
  };
}

function compareCohorts(cohorts, metric, baselineId) {
  requireArray(cohorts, 'cohorts');
  const baseline = cohorts.find(item => item.id === baselineId);
  if (!baseline) throw new RangeError('Baseline cohort was not found');
  const baselineValue = finiteNumber(baseline[metric], metric + ' baseline');
  return cohorts.map(cohort => {
    const value = finiteNumber(cohort[metric], metric + ' cohort');
    return {
      id: cohort.id,
      value,
      baselineValue,
      absoluteDifference: Math.round((value - baselineValue) * 100) / 100,
      relativeDifferencePercentage: baselineValue === 0 ? null : Math.round(((value - baselineValue) / Math.abs(baselineValue)) * 10000) / 100
    };
  });
}

function calculateEngagementDistribution(records, options = {}) {
  requireArray(records, 'records');
  const field = options.field || 'engagementScore';
  const bands = options.bands || [
    { label: 'low', minimum: 0, maximum: 33.33 },
    { label: 'moderate', minimum: 33.33, maximum: 66.67 },
    { label: 'high', minimum: 66.67, maximum: 100 }
  ];
  const counts = bands.map(band => ({ label: band.label, learnerCount: 0 }));
  for (const record of records) {
    const score = finiteNumber(record[field], field);
    if (score < 0 || score > 100) throw new RangeError(field + ' must be between 0 and 100');
    const index = bands.findIndex((band, position) => score >= band.minimum &&
      (score < band.maximum || (position === bands.length - 1 && score <= band.maximum)));
    if (index === -1) throw new RangeError('Score does not fit a configured engagement band');
    counts[index].learnerCount += 1;
  }
  return counts.map(item => ({ ...item, sharePercentage: percentage(item.learnerCount, records.length) }));
}

function calculateInstructorWorkload(assignments) {
  requireArray(assignments, 'assignments');
  const grouped = groupBy(assignments, assignment => String(assignment.instructorId || '(unassigned)'));
  return [...grouped.entries()].map(([instructorId, items]) => {
    const learners = new Set(items.map(item => item.learnerId).filter(Boolean));
    const courses = new Set(items.map(item => item.courseId).filter(Boolean));
    const hours = items.reduce((sum, item, index) => sum + finiteNumber(item.estimatedHours ?? 0, 'estimatedHours at index ' + index), 0);
    return {
      instructorId,
      assignmentCount: items.length,
      uniqueLearners: learners.size,
      uniqueCourses: courses.size,
      estimatedHours: Math.round(hours * 100) / 100
    };
  }).sort((a, b) => b.estimatedHours - a.estimatedHours || a.instructorId.localeCompare(b.instructorId));
}

function summarizeResourceUsage(events) {
  requireArray(events, 'events');
  const grouped = groupBy(events, event => String(event.resourceId || '(unknown)'));
  return [...grouped.entries()].map(([resourceId, items]) => {
    const uniqueLearners = new Set(items.map(item => item.learnerId).filter(Boolean));
    const minutes = items.reduce((sum, item, index) => sum + finiteNumber(item.durationMinutes ?? 0, 'durationMinutes at index ' + index), 0);
    return {
      resourceId,
      viewCount: items.length,
      uniqueLearners: uniqueLearners.size,
      totalDurationMinutes: Math.round(minutes * 100) / 100
    };
  }).sort((a, b) => b.viewCount - a.viewCount || a.resourceId.localeCompare(b.resourceId));
}

function calculateCompletionVelocity(snapshots) {
  requireArray(snapshots, 'snapshots');
  const byLearner = groupBy(snapshots, item => asIdentity(item.learnerId));
  const results = [];
  for (const [learnerId, items] of byLearner) {
    const ordered = [...items].sort((a, b) => dateValue(a.recordedAt, 'recordedAt') - dateValue(b.recordedAt, 'recordedAt'));
    if (ordered.length < 2) continue;
    const first = ordered[0];
    const last = ordered[ordered.length - 1];
    const start = finiteNumber(first.completionPercentage, 'completionPercentage');
    const end = finiteNumber(last.completionPercentage, 'completionPercentage');
    const elapsedDays = (dateValue(last.recordedAt, 'recordedAt') - dateValue(first.recordedAt, 'recordedAt')) / 86400000;
    results.push({
      learnerId,
      elapsedDays: Math.round(elapsedDays * 100) / 100,
      percentagePointChange: Math.round((end - start) * 100) / 100,
      percentagePointsPerDay: elapsedDays > 0 ? Math.round(((end - start) / elapsedDays) * 100) / 100 : null
    });
  }
  return results.sort((a, b) => String(a.learnerId).localeCompare(String(b.learnerId)));
}

function asIdentity(value) {
  if (value == null || value === '') throw new TypeError('learnerId is required');
  return String(value);
}

module.exports = {
  percentage,
  groupBy,
  summarizeCompletion,
  summarizeAssessmentAttempts,
  summarizeByDimension,
  buildActivityTimeline,
  calculateLearningFunnel,
  compareCohorts,
  calculateEngagementDistribution,
  calculateInstructorWorkload,
  summarizeResourceUsage,
  calculateCompletionVelocity
};
