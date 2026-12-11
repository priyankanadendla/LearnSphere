const test = require('node:test');
const assert = require('node:assert/strict');
const { validateCourse, validateStudent, validateAssessment } = require('../lib/validation');
test('course validation accepts a complete course and reports missing fields', () => {
  assert.deepEqual(validateCourse({ title:'Java', category:'Programming', instructor:'A Rao', level:'Beginner', status:'Active' }), []);
  assert.ok(validateCourse({ title:' ', level:'Expert', status:'Paused' }).length >= 3);
});
test('student validation rejects malformed email and missing enrollment', () => {
  assert.deepEqual(validateStudent({ name:'Aarav', email:'aarav@example.com', course:'Java', status:'Active' }), []);
  assert.ok(validateStudent({ name:'Aarav', email:'not-an-email', course:'', status:'Active' }).length >= 2);
});
test('assessment validation requires positive integer marks and a date', () => {
  assert.deepEqual(validateAssessment({ title:'Quiz', course:'Java', totalMarks:50, dueDate:'2026-12-20' }), []);
  assert.ok(validateAssessment({ title:'Quiz', course:'Java', totalMarks:0, dueDate:'not-a-date' }).length >= 2);
});
