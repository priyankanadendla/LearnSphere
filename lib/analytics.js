function summarizeLearningData(data = {}) {
  const courses = Array.isArray(data.courses) ? data.courses : [];
  const students = Array.isArray(data.students) ? data.students : [];
  const assessments = Array.isArray(data.assessments) ? data.assessments : [];
  return {
    totalCourses: courses.length,
    activeCourses: courses.filter(item => item.status === 'Active').length,
    totalStudents: students.length,
    activeStudents: students.filter(item => item.status === 'Active').length,
    totalAssessments: assessments.length,
    upcomingAssessments: assessments.filter(item => item.status !== 'Archived').length
  };
}
module.exports = { summarizeLearningData };
