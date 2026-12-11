'use strict';
function canAccessResource({ visibility = 'ENROLLED', isEnrolled = false, isInstructor = false, isPublished = true }) {
  const allowedVisibility = ['PUBLIC','ENROLLED','INSTRUCTOR'];
  if (!allowedVisibility.includes(visibility) || [isEnrolled,isInstructor,isPublished].some(v => typeof v !== 'boolean')) throw new TypeError('Invalid resource access policy');
  if (!isPublished && !isInstructor) return { allowed:false, reason:'NOT_PUBLISHED' };
  if (visibility === 'PUBLIC' || isInstructor) return { allowed:true, reason:'ACCESS_GRANTED' };
  if (visibility === 'ENROLLED' && isEnrolled) return { allowed:true, reason:'ACCESS_GRANTED' };
  return { allowed:false, reason: visibility === 'INSTRUCTOR' ? 'INSTRUCTOR_ONLY' : 'ENROLLMENT_REQUIRED' };
}
module.exports = { canAccessResource };
