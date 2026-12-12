'use strict';

function requireArray(value, name) {
  if (!Array.isArray(value)) throw new TypeError(name + ' must be an array');
}

function variance(values) {
  if (values.length < 2) return 0;
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  return values.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (values.length - 1);
}

function correlation(left, right) {
  if (left.length !== right.length || left.length < 2) return null;
  const leftMean = left.reduce((sum, value) => sum + value, 0) / left.length;
  const rightMean = right.reduce((sum, value) => sum + value, 0) / right.length;
  const leftVariance = variance(left);
  const rightVariance = variance(right);
  if (leftVariance === 0 || rightVariance === 0) return null;
  const covariance = left.reduce((sum, value, index) =>
    sum + (value - leftMean) * (right[index] - rightMean), 0) / (left.length - 1);
  return covariance / Math.sqrt(leftVariance * rightVariance);
}

function round(value, precision = 3) {
  const factor = 10 ** precision;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function normalizeItems(items) {
  requireArray(items, 'items');
  const ids = new Set();
  return items.map(item => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) {
      throw new TypeError('each item must be an object');
    }
    if (typeof item.id !== 'string' || !item.id.trim()) {
      throw new TypeError('item id is required');
    }
    if (ids.has(item.id)) throw new RangeError('item ids must be unique');
    ids.add(item.id);
    if (!Array.isArray(item.options) || item.options.length < 2) {
      throw new RangeError('each item needs at least two options');
    }
    if (!Number.isInteger(item.correctOption) ||
        item.correctOption < 0 || item.correctOption >= item.options.length) {
      throw new RangeError('correctOption must reference an available option');
    }
    const points = item.points === undefined ? 1 : Number(item.points);
    if (!Number.isFinite(points) || points <= 0) {
      throw new RangeError('item points must be a positive finite number');
    }
    return {
      id: item.id,
      options: item.options.map(String),
      correctOption: item.correctOption,
      points
    };
  });
}

function normalizeAttempts(attempts, items) {
  requireArray(attempts, 'attempts');
  const itemIds = new Set(items.map(item => item.id));
  const attemptIds = new Set();
  return attempts.map((attempt, index) => {
    if (!attempt || typeof attempt !== 'object' || Array.isArray(attempt)) {
      throw new TypeError('attempt at index ' + index + ' must be an object');
    }
    const attemptId = String(attempt.attemptId || attempt.learnerId || 'attempt-' + index);
    if (attemptIds.has(attemptId)) throw new RangeError('attempt identifiers must be unique');
    attemptIds.add(attemptId);
    const responses = attempt.responses;
    if (!responses || typeof responses !== 'object' || Array.isArray(responses)) {
      throw new TypeError('attempt responses must be an object');
    }
    for (const [itemId, selected] of Object.entries(responses)) {
      const item = items.find(candidate => candidate.id === itemId);
      if (!item) throw new RangeError('response references an unknown item');
      if (selected !== null && selected !== undefined &&
          (!Number.isInteger(selected) || selected < 0 || selected >= item.options.length)) {
        throw new RangeError('selected option is outside the item option range');
      }
    }
    return {
      attemptId,
      learnerId: attempt.learnerId == null ? null : String(attempt.learnerId),
      responses: { ...responses }
    };
  });
}

function classifyDifficulty(index) {
  if (index >= 0.8) return 'EASY';
  if (index >= 0.3) return 'MODERATE';
  return 'DIFFICULT';
}

function analyzeItem(item, attempts, totalScores, groupSize, precision = 3) {
  const correct = attempts.map(attempt =>
    attempt.responses[item.id] === item.correctOption ? 1 : 0
  );
  const correctCount = correct.reduce((sum, value) => sum + value, 0);
  const answeredCount = attempts.filter(attempt =>
    attempt.responses[item.id] !== null && attempt.responses[item.id] !== undefined
  ).length;
  const difficultyIndex = attempts.length ? correctCount / attempts.length : null;
  const optionCounts = item.options.map((label, optionIndex) => {
    const count = attempts.filter(attempt => attempt.responses[item.id] === optionIndex).length;
    return {
      optionIndex,
      label,
      count,
      responsePercentage: attempts.length ? round(count / attempts.length * 100, precision) : 0,
      isCorrect: optionIndex === item.correctOption
    };
  });
  const ordered = attempts.map((attempt, index) => ({
    correct: correct[index],
    score: totalScores[index],
    index
  })).sort((a, b) => b.score - a.score || a.index - b.index);
  const upper = ordered.slice(0, groupSize);
  const lower = ordered.slice(Math.max(0, ordered.length - groupSize));
  const upperRate = upper.length
    ? upper.reduce((sum, row) => sum + row.correct, 0) / upper.length : null;
  const lowerRate = lower.length
    ? lower.reduce((sum, row) => sum + row.correct, 0) / lower.length : null;
  const pointBiserial = correlation(correct, totalScores.map((score, index) =>
    score - correct[index] * item.points
  ));
  return {
    itemId: item.id,
    attemptCount: attempts.length,
    answeredCount,
    unansweredCount: attempts.length - answeredCount,
    correctCount,
    difficultyIndex: difficultyIndex === null ? null : round(difficultyIndex, precision),
    difficulty: difficultyIndex === null ? 'NO_DATA' : classifyDifficulty(difficultyIndex),
    discriminationIndex: upperRate === null || lowerRate === null
      ? null : round(upperRate - lowerRate, precision),
    upperGroupCorrectRate: upperRate === null ? null : round(upperRate, precision),
    lowerGroupCorrectRate: lowerRate === null ? null : round(lowerRate, precision),
    pointBiserial: pointBiserial === null ? null : round(pointBiserial, precision),
    distractors: optionCounts
  };
}

function analyzeAssessment(itemsInput, attemptsInput, options = {}) {
  const items = normalizeItems(itemsInput);
  const attempts = normalizeAttempts(attemptsInput, items);
  const precision = options.precision === undefined ? 3 : options.precision;
  if (!Number.isInteger(precision) || precision < 0 || precision > 6) {
    throw new RangeError('precision must be an integer between 0 and 6');
  }
  const scoreRows = attempts.map(attempt => items.reduce((sum, item) =>
    sum + (attempt.responses[item.id] === item.correctOption ? item.points : 0), 0
  ));
  const groupSize = Math.max(1, Math.ceil(attempts.length * 0.27));
  const itemAnalysis = items.map(item =>
    analyzeItem(item, attempts, scoreRows, groupSize, precision)
  );
  const itemVariances = items.map(item => variance(attempts.map(attempt =>
    attempt.responses[item.id] === item.correctOption ? item.points : 0
  )));
  const totalVariance = variance(scoreRows);
  const itemCount = items.length;
  const alpha = itemCount > 1 && totalVariance > 0
    ? itemCount / (itemCount - 1) *
      (1 - itemVariances.reduce((sum, value) => sum + value, 0) / totalVariance)
    : null;
  const meanScore = scoreRows.length
    ? scoreRows.reduce((sum, score) => sum + score, 0) / scoreRows.length : null;
  const maximumScore = items.reduce((sum, item) => sum + item.points, 0);
  return {
    attemptCount: attempts.length,
    itemCount,
    maximumScore,
    averageScore: meanScore === null ? null : round(meanScore, precision),
    averagePercentage: meanScore === null || maximumScore === 0
      ? null : round(meanScore / maximumScore * 100, precision),
    scoreVariance: attempts.length > 1 ? round(totalVariance, precision) : null,
    cronbachAlpha: alpha === null ? null : round(alpha, precision),
    itemAnalysis
  };
}

module.exports = {
  variance,
  correlation,
  classifyDifficulty,
  analyzeAssessment
};
