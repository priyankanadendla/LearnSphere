'use strict';
function validateAssessmentBlueprint(sections) {
  if (!Array.isArray(sections)) throw new TypeError('Sections must be an array');
  const errors = [], names = new Set(); let totalQuestions = 0, totalMarks = 0;
  sections.forEach((section, index) => {
    if (!section || typeof section.name !== 'string' || !section.name.trim()) errors.push({index,reason:'INVALID_SECTION_NAME'});
    else if (names.has(section.name)) errors.push({index,reason:'DUPLICATE_SECTION_NAME'}); else names.add(section.name);
    if (!Number.isInteger(section.questionCount) || section.questionCount <= 0) errors.push({index,reason:'INVALID_QUESTION_COUNT'}); else totalQuestions += section.questionCount;
    if (!Number.isFinite(section.marksPerQuestion) || section.marksPerQuestion <= 0) errors.push({index,reason:'INVALID_MARKS'}); else totalMarks += section.questionCount * section.marksPerQuestion;
  });
  return { valid: errors.length === 0, errors, totalQuestions, totalMarks };
}
module.exports = { validateAssessmentBlueprint };
