'use strict';
function validateSubmission({ learnerId, assignmentId, submittedAt, fileUrl, allowedExtensions=['pdf','docx','zip'], maxBytes=10*1024*1024, fileSizeBytes }) {
  const errors=[];
  if(typeof learnerId!=='string'||!learnerId.trim()) errors.push('Learner is required');
  if(typeof assignmentId!=='string'||!assignmentId.trim()) errors.push('Assignment is required');
  if(!Number.isFinite(Date.parse(submittedAt))) errors.push('A valid submission date is required');
  if(typeof fileUrl!=='string'||!/^https?:\/\//i.test(fileUrl)) errors.push('A valid HTTP(S) file URL is required');
  const extension=typeof fileUrl==='string' ? fileUrl.split('?')[0].split('.').pop().toLowerCase() : '';
  if(!Array.isArray(allowedExtensions)||!allowedExtensions.includes(extension)) errors.push('File type is not allowed');
  if(!Number.isFinite(fileSizeBytes)||fileSizeBytes<0||fileSizeBytes>maxBytes) errors.push('File size is outside the allowed limit');
  return {valid:errors.length===0,errors};
}
module.exports={validateSubmission};
