'use strict';
function isVisible(course,{includeDrafts=false,now=new Date()}={}) { if(!course || course.archived===true) return false; if(course.status==='DRAFT'&&!includeDrafts) return false; if(course.publishAt && Date.parse(course.publishAt)>now.getTime()) return false; if(course.unpublishAt && Date.parse(course.unpublishAt)<=now.getTime()) return false; return true; }
function visibleCourses(courses=[],options={}) { return courses.filter(c=>isVisible(c,options)); }
module.exports={isVisible,visibleCourses};
