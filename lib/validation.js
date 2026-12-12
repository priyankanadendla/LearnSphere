'use strict';

const requiredText = value => typeof value === 'string' && value.trim().length > 0;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

function isCalendarDate(value) {
  if (typeof value !== 'string') return false;
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day;
}

function validateCourse(course) {
  const errors = [];
  if (!requiredText(course?.title)) errors.push('title is required');
  if (!requiredText(course?.category)) errors.push('category is required');
  if (!requiredText(course?.instructor)) errors.push('instructor is required');
  if (!['Beginner', 'Intermediate', 'Advanced'].includes(course?.level)) {
    errors.push('level must be Beginner, Intermediate, or Advanced');
  }
  if (!['Active', 'Draft'].includes(course?.status)) {
    errors.push('status must be Active or Draft');
  }
  return errors;
}

function validateStudent(student) {
  const errors = [];
  if (!requiredText(student?.name)) errors.push('name is required');
  if (!EMAIL_PATTERN.test(student?.email || '')) errors.push('email must be valid');
  if (!requiredText(student?.course)) errors.push('course is required');
  if (!['Active', 'Inactive'].includes(student?.status)) {
    errors.push('status must be Active or Inactive');
  }
  return errors;
}

function validateAssessment(assessment) {
  const errors = [];
  if (!requiredText(assessment?.title)) errors.push('title is required');
  if (!requiredText(assessment?.course)) errors.push('course is required');
  if (!Number.isInteger(Number(assessment?.totalMarks)) || Number(assessment.totalMarks) < 1) {
    errors.push('totalMarks must be a positive integer');
  }
  if (!isCalendarDate(assessment?.dueDate)) {
    errors.push('dueDate must be a valid YYYY-MM-DD date');
  }
  return errors;
}

module.exports = { validateCourse, validateStudent, validateAssessment, isCalendarDate };
