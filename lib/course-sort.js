'use strict';
function sortCourses(courses=[], sortBy='title', direction='asc') {
 if(!Array.isArray(courses)) throw new TypeError('courses must be an array');
 if(!['title','createdAt','rating','enrollmentCount'].includes(sortBy)) throw new RangeError('unsupported sort field');
 if(!['asc','desc'].includes(direction)) throw new RangeError('direction must be asc or desc');
 const sign=direction==='asc'?1:-1;
 return [...courses].sort((a,b)=>{
  const x=a&&a[sortBy],y=b&&b[sortBy];
  if(x===y)return 0;if(x===undefined||x===null)return 1;if(y===undefined||y===null)return -1;
  if(typeof x==='string'&&typeof y==='string')return sign*x.localeCompare(y);
  return sign*(Number(x)-Number(y));
 });
}
module.exports={sortCourses};