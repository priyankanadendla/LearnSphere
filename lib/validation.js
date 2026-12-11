const requiredText = (value) => typeof value === 'string' && value.trim().length > 0;
function validateCourse(course) {
  const errors = [];
  if (!requiredText(course?.title)) errors.push('title is required');
  if (!requiredText(course?.category)) errors.push('category is required');
  if (!requiredText(course?.instructor)) errors.push('instructor is required');
  if (!['Beginner', 'Intermediate', 'Advanced'].includes(course?.level)) errors.push('level must be Beginner, Intermediate, or Advanced');
  if (!['Active', 'Draft'].includes(course?.status)) errors.push('status must be Active or Draft');
  return errors;
}
function validateStudent(student) {
  const errors = [];
  if (!requiredText(student?.name)) errors.push('name is required');
  if (!/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(student?.email || '')) errors.push('email must be valid');
  if (!requiredText(student?.course)) errors.push('course is required');
  if (!['Active', 'Inactive'].includes(student?.status)) errors.push('status must be Active or Inactive');
  return errors;
}
function validateAssessment(assessment) {
  const errors = [];
  if (!requiredText(assessment?.title)) errors.push('title is required');
  if (!requiredText(assessment?.course)) errors.push('course is required');
  if (!Number.isInteger(Number(assessment?.totalMarks)) || Number(assessment.totalMarks) < 1) errors.push('totalMarks must be a positive integer');
  if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(assessment?.dueDate || '') || Number.isNaN(Date.parse(assessment.dueDate))) errors.push('dueDate must be a valid YYYY-MM-DD date');
  return errors;
}
module.exports = { validateCourse, validateStudent, validateAssessment };
