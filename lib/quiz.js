'use strict';
function validateQuizQuestion(question) {
  const errors=[];
  if (!question || typeof question !== 'object' || Array.isArray(question)) return { valid:false, errors:['Question must be an object'] };
  if (typeof question.prompt !== 'string' || !question.prompt.trim()) errors.push('Prompt is required');
  if (!Array.isArray(question.options) || question.options.length < 2) errors.push('At least two options are required');
  else if (question.options.some(o => typeof o !== 'string' || !o.trim())) errors.push('Options must be non-empty strings');
  if (!Number.isInteger(question.correctOption) || !Array.isArray(question.options) || question.correctOption < 0 || question.correctOption >= question.options.length) errors.push('correctOption must reference an existing option');
  return { valid:errors.length===0, errors };
}
module.exports={validateQuizQuestion};
