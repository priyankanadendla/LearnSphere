function normalizeSearchText(value) { return String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase(); }
function searchRecords(records, query, fields) {
  const needle = normalizeSearchText(query);
  if (!needle) return [...records];
  return records.filter(record => fields.some(field => normalizeSearchText(record[field]).includes(needle)));
}
function filterByStatus(records, status) { return !status ? [...records] : records.filter(record => record.status === status); }
module.exports = { normalizeSearchText, searchRecords, filterByStatus };
