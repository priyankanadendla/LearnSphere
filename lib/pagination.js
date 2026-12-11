function normalizePagination(query = {}, options = {}) {
  const defaultLimit = Number.isInteger(options.defaultLimit) ? options.defaultLimit : 20;
  const maxLimit = Number.isInteger(options.maxLimit) ? options.maxLimit : 100;
  const pageValue = Number.parseInt(query.page, 10);
  const limitValue = Number.parseInt(query.limit, 10);
  const page = Number.isFinite(pageValue) && pageValue > 0 ? pageValue : 1;
  const requested = Number.isFinite(limitValue) && limitValue > 0 ? limitValue : defaultLimit;
  const limit = Math.min(requested, maxLimit);
  return { page, limit, offset: (page - 1) * limit };
}
function paginate(items, query, options) {
  const { page, limit, offset } = normalizePagination(query, options);
  return { items: items.slice(offset, offset + limit), page, limit, total: items.length, totalPages: Math.ceil(items.length / limit) };
}
module.exports = { normalizePagination, paginate };
