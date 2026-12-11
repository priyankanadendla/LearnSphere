'use strict';
function buildCourseFacets(courses) {
  if (!Array.isArray(courses)) throw new TypeError('Courses must be an array');
  const categories = new Map(), levels = new Map();
  for (const course of courses) {
    if (!course || typeof course.category !== 'string' || typeof course.level !== 'string') throw new TypeError('Each course needs category and level');
    categories.set(course.category,(categories.get(course.category)||0)+1);
    levels.set(course.level,(levels.get(course.level)||0)+1);
  }
  const toList = map => [...map].sort(([a],[b])=>a.localeCompare(b)).map(([value,count])=>({value,count}));
  return { total:courses.length, categories:toList(categories), levels:toList(levels) };
}
module.exports = { buildCourseFacets };
