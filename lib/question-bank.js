'use strict';
function filterQuestions(questions = [], filters = {}) {
 if (!Array.isArray(questions)) throw new TypeError('questions must be an array');
 const { topic, difficulty, type, active } = filters;
 return questions.filter(q => q && (!topic || q.topic === topic) && (!difficulty || q.difficulty === difficulty) && (!type || q.type === type) && (active === undefined || q.active === active));
}
module.exports = { filterQuestions };