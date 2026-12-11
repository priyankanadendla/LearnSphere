'use strict';
function validateLessonResource(resource) {
  const errors=[];
  if(!resource||typeof resource!=='object'||Array.isArray(resource)) return {valid:false,errors:['Resource must be an object']};
  if(typeof resource.title!=='string'||!resource.title.trim()) errors.push('Title is required');
  if(typeof resource.url!=='string') errors.push('URL is required');
  else {try{const url=new URL(resource.url);if(!['http:','https:'].includes(url.protocol)) errors.push('Only HTTP and HTTPS resources are allowed');}catch{errors.push('A valid URL is required');}}
  if(!['VIDEO','ARTICLE','DOCUMENT','LINK'].includes(resource.type)) errors.push('Resource type is invalid');
  return {valid:errors.length===0,errors};
}
module.exports={validateLessonResource};
