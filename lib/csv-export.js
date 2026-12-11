'use strict';
function escapeCsv(value) {
  const text=value==null?'':String(value);
  return /[",\r\n]/.test(text)?'"'+text.replace(/"/g,'""')+'"':text;
}
function toCsv(rows, columns) {
  if (!Array.isArray(rows) || !Array.isArray(columns) || columns.length===0 || columns.some(c=>typeof c!=='string' || !c)) throw new TypeError('rows and non-empty column names are required');
  return [columns.map(escapeCsv).join(','),...rows.map(row=>columns.map(column=>escapeCsv(row&&row[column])).join(','))].join('\r\n');
}
module.exports={toCsv};
