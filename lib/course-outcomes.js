'use strict';

function requireArray(value, name) {
  if (!Array.isArray(value)) throw new TypeError(name + ' must be an array');
}

function requireText(value, name) {
  if (typeof value !== 'string' || !value.trim()) {
    throw new TypeError(name + ' must be a non-empty string');
  }
  return value.trim();
}

function parseDate(value, name) {
  const date = new Date(value);
  if (!value || Number.isNaN(date.getTime())) {
    throw new TypeError(name + ' must be a valid date');
  }
  return date;
}

function round(value, places = 2) {
  const factor = 10 ** places;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

function summarizeCourseOutcomes({
  courses,
  students,
  assessments,
  results = [],
  asOf = new Date(),
  passPercentage = 40
} = {}) {
  requireArray(courses, 'courses');
  requireArray(students, 'students');
  requireArray(assessments, 'assessments');
  requireArray(results, 'results');

  const referenceDate = parseDate(asOf, 'asOf');
  if (!Number.isFinite(passPercentage) || passPercentage < 0 || passPercentage > 100) {
    throw new TypeError('passPercentage must be between 0 and 100');
  }

  const courseByName = new Map();
  for (const course of courses) {
    if (!course || typeof course !== 'object') throw new TypeError('Each course must be an object');
    const name = requireText(course.title, 'course.title');
    if (courseByName.has(name)) throw new TypeError('Course titles must be unique');
    courseByName.set(name, {
      courseId: course.id == null ? null : String(course.id),
      course: name,
      status: course.status || 'Unspecified',
      learnerCount: 0,
      activeLearnerCount: 0,
      assessmentCount: 0,
      overdueAssessmentCount: 0,
      upcomingAssessmentCount: 0,
      submittedResultCount: 0,
      passedResultCount: 0,
      averageScorePercentage: null,
      passRatePercentage: null
    });
  }

  const studentIds = new Set();
  const studentCourseById = new Map();
  for (const student of students) {
    if (!student || typeof student !== 'object') throw new TypeError('Each student must be an object');
    const id = requireText(String(student.id == null ? '' : student.id), 'student.id');
    if (studentIds.has(id)) throw new TypeError('Student ids must be unique');
    studentIds.add(id);
    const courseName = requireText(student.course, 'student.course');
    studentCourseById.set(id, courseName);
    const summary = courseByName.get(courseName);
    if (!summary) continue;
    summary.learnerCount += 1;
    if (String(student.status || '').toLowerCase() === 'active') {
      summary.activeLearnerCount += 1;
    }
  }

  const assessmentById = new Map();
  for (const assessment of assessments) {
    if (!assessment || typeof assessment !== 'object') throw new TypeError('Each assessment must be an object');
    const id = requireText(String(assessment.id == null ? '' : assessment.id), 'assessment.id');
    if (assessmentById.has(id)) throw new TypeError('Assessment ids must be unique');
    const courseName = requireText(assessment.course, 'assessment.course');
    const dueDate = parseDate(assessment.dueDate, 'assessment.dueDate');
    if (!Number.isFinite(assessment.totalMarks) || assessment.totalMarks <= 0) {
      throw new TypeError('assessment.totalMarks must be a positive number');
    }
    assessmentById.set(id, { courseName, totalMarks: assessment.totalMarks });
    const summary = courseByName.get(courseName);
    if (!summary) continue;
    summary.assessmentCount += 1;
    if (dueDate.getTime() < referenceDate.getTime()) summary.overdueAssessmentCount += 1;
    else summary.upcomingAssessmentCount += 1;
  }

  const seenSubmissions = new Set();
  const scoreTotals = new Map();
  for (const result of results) {
    if (!result || typeof result !== 'object') throw new TypeError('Each result must be an object');
    const assessmentId = requireText(String(result.assessmentId == null ? '' : result.assessmentId), 'result.assessmentId');
    const studentId = requireText(String(result.studentId == null ? '' : result.studentId), 'result.studentId');
    const assessment = assessmentById.get(assessmentId);
    if (!assessment) throw new TypeError('Result references an unknown assessment: ' + assessmentId);
    if (!studentIds.has(studentId)) throw new TypeError('Result references an unknown student: ' + studentId);
    if (studentCourseById.get(studentId) !== assessment.courseName) {
      throw new TypeError('Result learner is not enrolled in the assessment course');
    }
    if (!Number.isFinite(result.marksObtained) || result.marksObtained < 0 || result.marksObtained > assessment.totalMarks) {
      throw new TypeError('result.marksObtained must be between zero and the assessment total');
    }
    const key = assessmentId + ':' + studentId;
    if (seenSubmissions.has(key)) throw new TypeError('Duplicate result for assessment and student');
    seenSubmissions.add(key);

    const summary = courseByName.get(assessment.courseName);
    if (!summary) continue;
    const percentage = result.marksObtained / assessment.totalMarks * 100;
    const totals = scoreTotals.get(assessment.courseName) || { score: 0, passed: 0, count: 0 };
    totals.score += percentage;
    totals.count += 1;
    if (percentage >= passPercentage) totals.passed += 1;
    scoreTotals.set(assessment.courseName, totals);
    summary.submittedResultCount += 1;
    if (percentage >= passPercentage) summary.passedResultCount += 1;
  }

  const summaries = [...courseByName.values()].map(summary => {
    const totals = scoreTotals.get(summary.course);
    if (totals) {
      summary.averageScorePercentage = round(totals.score / totals.count);
      summary.passRatePercentage = round(totals.passed / totals.count * 100);
    }
    return summary;
  });

  return {
    asOf: referenceDate.toISOString(),
    passPercentage,
    totals: {
      courses: summaries.length,
      learners: summaries.reduce((sum, item) => sum + item.learnerCount, 0),
      assessments: summaries.reduce((sum, item) => sum + item.assessmentCount, 0),
      overdueAssessments: summaries.reduce((sum, item) => sum + item.overdueAssessmentCount, 0),
      submittedResults: summaries.reduce((sum, item) => sum + item.submittedResultCount, 0)
    },
    courses: summaries
  };
}

module.exports = { summarizeCourseOutcomes };
