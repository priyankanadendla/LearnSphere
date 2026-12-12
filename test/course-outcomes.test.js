'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { summarizeCourseOutcomes } = require('../lib/course-outcomes');

const courses = [
  { id: 'c1', title: 'Java Programming Fundamentals', status: 'Active' },
  { id: 'c2', title: 'React Development', status: 'Archived' }
];
const students = [
  { id: 's1', course: 'Java Programming Fundamentals', status: 'Active' },
  { id: 's2', course: 'Java Programming Fundamentals', status: 'Inactive' },
  { id: 's3', course: 'React Development', status: 'Active' }
];
const assessments = [
  { id: 'a1', course: 'Java Programming Fundamentals', dueDate: '2026-12-10', totalMarks: 50 },
  { id: 'a2', course: 'Java Programming Fundamentals', dueDate: '2026-12-20', totalMarks: 100 },
  { id: 'a3', course: 'React Development', dueDate: '2026-12-15', totalMarks: 20 }
];

test('summarizes enrollment, assessment timing and result outcomes by course', () => {
  const report = summarizeCourseOutcomes({
    courses, students, assessments,
    results: [
      { assessmentId: 'a1', studentId: 's1', marksObtained: 40 },
      { assessmentId: 'a1', studentId: 's2', marksObtained: 15 },
      { assessmentId: 'a2', studentId: 's1', marksObtained: 80 },
      { assessmentId: 'a3', studentId: 's3', marksObtained: 10 }
    ],
    asOf: '2026-12-12T00:00:00.000Z'
  });

  assert.deepEqual(report.totals, {
    courses: 2, learners: 3, assessments: 3,
    overdueAssessments: 1, submittedResults: 4
  });
  assert.deepEqual(report.courses[0], {
    courseId: 'c1',
    course: 'Java Programming Fundamentals',
    status: 'Active',
    learnerCount: 2,
    activeLearnerCount: 1,
    assessmentCount: 2,
    overdueAssessmentCount: 1,
    upcomingAssessmentCount: 1,
    submittedResultCount: 3,
    passedResultCount: 2,
    averageScorePercentage: 63.33,
    passRatePercentage: 66.67
  });
  assert.equal(report.courses[1].averageScorePercentage, 50);
});

test('uses an explicit pass threshold and leaves score metrics null without results', () => {
  const report = summarizeCourseOutcomes({
    courses, students, assessments, passPercentage: 60,
    asOf: '2026-12-12'
  });
  assert.equal(report.courses[0].averageScorePercentage, null);
  assert.equal(report.courses[0].passRatePercentage, null);
  assert.equal(report.courses[0].passedResultCount, 0);
  assert.equal(report.totals.submittedResults, 0);
});

test('treats an assessment due on the reference date as upcoming', () => {
  const report = summarizeCourseOutcomes({
    courses: [courses[0]], students: [students[0]],
    assessments: [{ id: 'same-day', course: courses[0].title, dueDate: '2026-12-12', totalMarks: 10 }],
    asOf: '2026-12-12T00:00:00.000Z'
  });
  assert.equal(report.courses[0].overdueAssessmentCount, 0);
  assert.equal(report.courses[0].upcomingAssessmentCount, 1);
});

test('ignores records assigned to courses outside the supplied course catalog', () => {
  const report = summarizeCourseOutcomes({
    courses: [courses[0]],
    students: [...students, { id: 's4', course: 'Unlisted course', status: 'Active' }],
    assessments: [...assessments, { id: 'a4', course: 'Unlisted course', dueDate: '2026-12-20', totalMarks: 10 }],
    asOf: '2026-12-12'
  });
  assert.equal(report.totals.learners, 2);
  assert.equal(report.totals.assessments, 2);
});

test('rejects missing arrays and invalid pass thresholds', () => {
  assert.throws(() => summarizeCourseOutcomes(), /courses must be an array/);
  assert.throws(() => summarizeCourseOutcomes({
    courses, students, assessments, passPercentage: 101
  }), /passPercentage/);
});

test('rejects duplicate course titles, learner ids and assessment ids', () => {
  assert.throws(() => summarizeCourseOutcomes({
    courses: [...courses, { title: courses[0].title }], students, assessments
  }), /Course titles must be unique/);
  assert.throws(() => summarizeCourseOutcomes({
    courses, students: [...students, students[0]], assessments
  }), /Student ids must be unique/);
  assert.throws(() => summarizeCourseOutcomes({
    courses, students, assessments: [...assessments, assessments[0]]
  }), /Assessment ids must be unique/);
});

test('rejects invalid dates, marks and references', () => {
  assert.throws(() => summarizeCourseOutcomes({
    courses, students, assessments: [{ ...assessments[0], dueDate: 'not-a-date' }]
  }), /dueDate/);
  assert.throws(() => summarizeCourseOutcomes({
    courses, students, assessments: [{ ...assessments[0], totalMarks: 0 }]
  }), /totalMarks/);
  assert.throws(() => summarizeCourseOutcomes({
    courses, students, assessments,
    results: [{ assessmentId: 'missing', studentId: 's1', marksObtained: 1 }]
  }), /unknown assessment/);
  assert.throws(() => summarizeCourseOutcomes({
    courses, students, assessments,
    results: [{ assessmentId: 'a1', studentId: 'missing', marksObtained: 1 }]
  }), /unknown student/);
  assert.throws(() => summarizeCourseOutcomes({
    courses, students, assessments,
    results: [{ assessmentId: 'a1', studentId: 's1', marksObtained: 51 }]
  }), /between zero and the assessment total/);
  assert.throws(() => summarizeCourseOutcomes({
    courses, students, assessments,
    results: [{ assessmentId: 'a3', studentId: 's1', marksObtained: 10 }]
  }), /not enrolled in the assessment course/);
});

test('rejects duplicate submissions for one assessment and learner', () => {
  const submission = { assessmentId: 'a1', studentId: 's1', marksObtained: 20 };
  assert.throws(() => summarizeCourseOutcomes({
    courses, students, assessments, results: [submission, submission]
  }), /Duplicate result/);
});
