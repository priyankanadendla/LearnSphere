'use strict';
function addBookmark(bookmarks=[],courseId) { if(!courseId) throw new TypeError('courseId is required'); return [...new Set([...bookmarks,String(courseId)])]; }
function removeBookmark(bookmarks=[],courseId) { return bookmarks.filter(id=>String(id)!==String(courseId)); }
function isBookmarked(bookmarks=[],courseId) { return bookmarks.some(id=>String(id)===String(courseId)); }
module.exports={addBookmark,removeBookmark,isBookmarked};
