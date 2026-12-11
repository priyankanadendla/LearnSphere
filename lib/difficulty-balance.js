'use strict';
const LEVELS = ['EASY', 'MEDIUM', 'HARD'];
function summarizeDifficulty(questions) {
  if (!Array.isArray(questions)) throw new TypeError('Questions must be an array');
  const counts = { EASY: 0, MEDIUM: 0, HARD: 0 };
  for (const question of questions) {
    if (!question || !LEVELS.includes(question.difficulty)) throw new TypeError('Each question needs a supported difficulty');
    counts[question.difficulty]++;
  }
  const total = questions.length;
  const percentages = Object.fromEntries(LEVELS.map(level => [level, total ? Math.round(counts[level] / total * 100) : 0]));
  return { total, counts, percentages };
}
module.exports = { summarizeDifficulty };
