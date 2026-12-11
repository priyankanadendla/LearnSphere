'use strict';
const DEFAULT_TYPES=['application/pdf','text/plain','image/png','image/jpeg','application/zip'];
function validateSubmissionFile(file, options = {}) {
 const maxBytes=Number.isFinite(options.maxBytes)?options.maxBytes:10*1024*1024;
 const allowed=options.allowedTypes||DEFAULT_TYPES;
 const errors=[];
 if (!file || typeof file!=='object') return {valid:false,errors:['file metadata is required']};
 if (typeof file.name!=='string' || !file.name.trim()) errors.push('file name is required');
 if (!Number.isInteger(file.size) || file.size<=0) errors.push('file size must be a positive integer');
 else if (file.size>maxBytes) errors.push('file exceeds maximum size');
 if (!allowed.includes(file.mimeType)) errors.push('file type is not allowed');
 return {valid:errors.length===0,errors};
}
module.exports={validateSubmissionFile,DEFAULT_TYPES};