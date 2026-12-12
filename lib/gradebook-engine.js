'use strict';

const DEFAULT_SCALE = Object.freeze([
  { minimum: 90, grade: 'A' },
  { minimum: 80, grade: 'B' },
  { minimum: 70, grade: 'C' },
  { minimum: 60, grade: 'D' },
  { minimum: 0, grade: 'F' }
]);

function requireArray(value, name) {
  if (!Array.isArray(value)) throw new TypeError(name + ' must be an array');
}

function finite(value, name) {
  const number = Number(value);
  if (!Number.isFinite(number)) throw new TypeError(name + ' must be finite');
  return number;
}

function nonEmpty(value, name) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new TypeError(name + ' must be a non-empty string');
  }
  return value.trim();
}

function round(value, precision) {
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function normalizeScheme(scheme) {
  if (!scheme || typeof scheme !== 'object') throw new TypeError('scheme is required');
  requireArray(scheme.categories, 'categories');
  requireArray(scheme.assignments, 'assignments');
  if (!scheme.categories.length) throw new RangeError('at least one grade category is required');
  const categories = scheme.categories.map(category => ({
    id: nonEmpty(category.id, 'category.id'),
    name: nonEmpty(category.name || category.id, 'category.name'),
    weight: finite(category.weight, 'category.weight')
  }));
  if (new Set(categories.map(item => item.id)).size !== categories.length) {
    throw new RangeError('category identifiers must be unique');
  }
  if (categories.some(item => item.weight < 0 || item.weight > 100)) {
    throw new RangeError('category weights must be between 0 and 100');
  }
  const weightTotal = categories.reduce((sum, item) => sum + item.weight, 0);
  if (Math.abs(weightTotal - 100) > 0.0001) {
    throw new RangeError('category weights must total 100');
  }
  const categoryIds = new Set(categories.map(item => item.id));
  const assignments = scheme.assignments.map(assignment => {
    const id = nonEmpty(assignment.id, 'assignment.id');
    const categoryId = nonEmpty(assignment.categoryId, 'assignment.categoryId');
    if (!categoryIds.has(categoryId)) throw new RangeError('assignment references an unknown category');
    const pointsPossible = finite(assignment.pointsPossible, 'assignment.pointsPossible');
    if (pointsPossible <= 0) throw new RangeError('pointsPossible must be greater than zero');
    return {
      id,
      categoryId,
      pointsPossible,
      title: String(assignment.title || id),
      extraCredit: assignment.extraCredit === true
    };
  });
  if (new Set(assignments.map(item => item.id)).size !== assignments.length) {
    throw new RangeError('assignment identifiers must be unique');
  }
  const missingPolicy = scheme.missingPolicy || 'zero';
  if (!['zero', 'exclude', 'incomplete'].includes(missingPolicy)) {
    throw new RangeError('missingPolicy must be zero, exclude, or incomplete');
  }
  const precision = scheme.precision === undefined ? 2 : scheme.precision;
  if (!Number.isInteger(precision) || precision < 0 || precision > 6) {
    throw new RangeError('precision must be an integer between 0 and 6');
  }
  const dropLowest = scheme.dropLowest || {};
  if (!dropLowest || typeof dropLowest !== 'object' || Array.isArray(dropLowest)) {
    throw new TypeError('dropLowest must be an object keyed by category');
  }
  for (const [categoryId, count] of Object.entries(dropLowest)) {
    if (!categoryIds.has(categoryId)) throw new RangeError('dropLowest references an unknown category');
    if (!Number.isInteger(count) || count < 0) throw new RangeError('dropLowest counts must be non-negative integers');
  }
  const gradeScale = scheme.gradeScale || DEFAULT_SCALE;
  requireArray(gradeScale, 'gradeScale');
  if (!gradeScale.length) throw new RangeError('gradeScale cannot be empty');
  const normalizedScale = gradeScale.map(band => ({
    minimum: finite(band.minimum, 'gradeScale.minimum'),
    grade: nonEmpty(band.grade, 'gradeScale.grade')
  })).sort((a, b) => b.minimum - a.minimum);
  if (normalizedScale[normalizedScale.length - 1].minimum > 0 ||
      normalizedScale.some((band, index) => band.minimum < 0 || band.minimum > 100 ||
        (index > 0 && band.minimum === normalizedScale[index - 1].minimum))) {
    throw new RangeError('gradeScale must have unique thresholds from 0 to 100');
  }
  return { categories, assignments, missingPolicy, precision, dropLowest, gradeScale: normalizedScale };
}

function normalizeSubmissions(submissions, assignments) {
  requireArray(submissions, 'submissions');
  const assignmentMap = new Map(assignments.map(item => [item.id, item]));
  const seen = new Set();
  return submissions.map(submission => {
    const learnerId = nonEmpty(submission.learnerId, 'submission.learnerId');
    const assignmentId = nonEmpty(submission.assignmentId, 'submission.assignmentId');
    const assignment = assignmentMap.get(assignmentId);
    if (!assignment) throw new RangeError('submission references an unknown assignment');
    const key = learnerId + '\u0000' + assignmentId;
    if (seen.has(key)) throw new RangeError('duplicate learner submission for an assignment');
    seen.add(key);
    const status = submission.status || 'submitted';
    if (!['submitted', 'missing', 'excused'].includes(status)) {
      throw new RangeError('submission status must be submitted, missing, or excused');
    }
    let pointsEarned = 0;
    if (status === 'submitted') {
      pointsEarned = finite(submission.pointsEarned, 'submission.pointsEarned');
      if (pointsEarned < 0 || (!assignment.extraCredit && pointsEarned > assignment.pointsPossible)) {
        throw new RangeError('pointsEarned is outside the assignment range');
      }
      const penalty = submission.latePenaltyPercentage === undefined
        ? 0 : finite(submission.latePenaltyPercentage, 'latePenaltyPercentage');
      if (penalty < 0 || penalty > 100) throw new RangeError('late penalty must be between 0 and 100');
      pointsEarned *= 1 - penalty / 100;
    }
    return { learnerId, assignmentId, status, pointsEarned };
  });
}

function letterFor(percentage, scale) {
  if (percentage === null) return null;
  const band = scale.find(item => percentage >= item.minimum);
  return band ? band.grade : null;
}

function calculateLearnerGrade(learnerId, scheme, submissions, overrides = {}) {
  const learnerSubmissions = submissions.filter(item => item.learnerId === learnerId);
  const submissionMap = new Map(learnerSubmissions.map(item => [item.assignmentId, item]));
  const missingAssignments = [];
  const incompleteAssignments = [];
  const categories = scheme.categories.map(category => {
    const results = scheme.assignments.filter(item => item.categoryId === category.id).map(assignment => {
      const submission = submissionMap.get(assignment.id);
      if (!submission || submission.status === 'missing') {
        missingAssignments.push(assignment.id);
        if (scheme.missingPolicy === 'exclude') return null;
        if (scheme.missingPolicy === 'incomplete') {
          incompleteAssignments.push(assignment.id);
          return null;
        }
        return {
          assignmentId: assignment.id,
          pointsEarned: 0,
          pointsPossible: assignment.pointsPossible,
          percentage: 0,
          missing: true
        };
      }
      if (submission.status === 'excused') return null;
      return {
        assignmentId: assignment.id,
        pointsEarned: submission.pointsEarned,
        pointsPossible: assignment.pointsPossible,
        percentage: submission.pointsEarned / assignment.pointsPossible * 100,
        missing: false
      };
    }).filter(Boolean);

    const dropCount = scheme.dropLowest[category.id] || 0;
    const dropped = [...results].sort((a, b) =>
      a.percentage - b.percentage || a.assignmentId.localeCompare(b.assignmentId)
    ).slice(0, Math.min(dropCount, results.length));
    const droppedIds = new Set(dropped.map(item => item.assignmentId));
    const counted = results.filter(item => !droppedIds.has(item.assignmentId));
    const possible = counted.reduce((sum, item) => sum + item.pointsPossible, 0);
    const earned = counted.reduce((sum, item) => sum + item.pointsEarned, 0);
    const categoryPercentage = possible ? earned / possible * 100 : null;
    return {
      categoryId: category.id,
      categoryName: category.name,
      weight: category.weight,
      percentage: categoryPercentage === null ? null : round(categoryPercentage, scheme.precision),
      assignmentsCounted: counted.length,
      assignmentsDropped: dropped.map(item => item.assignmentId),
      pointsEarned: round(earned, scheme.precision),
      pointsPossible: round(possible, scheme.precision)
    };
  });

  const incomplete = scheme.missingPolicy === 'incomplete' && incompleteAssignments.length > 0;
  const activeCategories = categories.filter(category => category.percentage !== null);
  const activeWeight = activeCategories.reduce((sum, category) => sum + category.weight, 0);
  const computedPercentage = incomplete || activeWeight === 0
    ? null
    : round(activeCategories.reduce((sum, category) =>
        sum + category.percentage * category.weight, 0) / activeWeight, scheme.precision);

  const override = overrides[learnerId];
  if (override !== undefined) {
    if (!override || typeof override !== 'object') throw new TypeError('grade override must be an object');
    const percentage = finite(override.percentage, 'override.percentage');
    if (percentage < 0 || percentage > 100) throw new RangeError('override percentage must be between 0 and 100');
    if (typeof override.reason !== 'string' || override.reason.trim() === '') {
      throw new TypeError('grade override requires a reason');
    }
  }
  const finalPercentage = override ? Number(override.percentage) : computedPercentage;
  return {
    learnerId,
    status: incomplete ? 'INCOMPLETE' : finalPercentage === null ? 'NOT_GRADED' : 'GRADED',
    computedPercentage,
    finalPercentage,
    letterGrade: letterFor(finalPercentage, scheme.gradeScale),
    overridden: Boolean(override),
    overrideReason: override ? override.reason.trim() : null,
    missingAssignments,
    categories
  };
}

function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2
    ? sorted[middle]
    : (sorted[middle - 1] + sorted[middle]) / 2;
}

function calculateGradebook(schemeInput, submissionsInput, options = {}) {
  const scheme = normalizeScheme(schemeInput);
  const submissions = normalizeSubmissions(submissionsInput, scheme.assignments);
  const learnerIds = [...new Set([
    ...submissions.map(item => item.learnerId),
    ...Object.keys(options.gradeOverrides || {})
  ])].sort();
  const learners = learnerIds.map(learnerId =>
    calculateLearnerGrade(learnerId, scheme, submissions, options.gradeOverrides || {})
  );
  const graded = learners.filter(item => item.finalPercentage !== null);
  const percentages = graded.map(item => item.finalPercentage);
  const distribution = Object.create(null);
  for (const learner of graded) {
    distribution[learner.letterGrade] = (distribution[learner.letterGrade] || 0) + 1;
  }
  const average = percentages.length
    ? percentages.reduce((sum, value) => sum + value, 0) / percentages.length
    : null;
  const passingThreshold = options.passingThreshold === undefined
    ? 60 : finite(options.passingThreshold, 'passingThreshold');
  if (passingThreshold < 0 || passingThreshold > 100) {
    throw new RangeError('passingThreshold must be between 0 and 100');
  }
  return {
    learnerCount: learners.length,
    gradedCount: graded.length,
    incompleteCount: learners.filter(item => item.status === 'INCOMPLETE').length,
    ungradedCount: learners.filter(item => item.status === 'NOT_GRADED').length,
    averagePercentage: average === null ? null : round(average, scheme.precision),
    medianPercentage: percentages.length ? round(median(percentages), scheme.precision) : null,
    passRate: graded.length
      ? round(graded.filter(item => item.finalPercentage >= passingThreshold).length / graded.length * 100, scheme.precision)
      : null,
    gradeDistribution: distribution,
    learners
  };
}

module.exports = {
  DEFAULT_SCALE,
  normalizeScheme,
  normalizeSubmissions,
  calculateLearnerGrade,
  calculateGradebook
};
