const mongoose = require("mongoose");

/**
 * Standardized offset and cursor pagination parsers for ResidentOne API.
 */
function parsePagination(query = {}, defaultLimit = 20, maxLimit = 100) {
  if (query.all === true || query.all === "true" || query.all === "1") {
    return {
      page: 1,
      limit: null,
      skip: 0,
      isAll: true,
    };
  }

  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const rawLimit = parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, rawLimit));
  const skip = (page - 1) * limit;

  return {
    page,
    limit,
    skip,
    isAll: false,
  };
}

function buildPaginationMeta(totalCount, page = 1, limit = 20) {
  if (!limit) {
    return {
      page: 1,
      limit: totalCount,
      totalCount,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    };
  }

  const totalPages = Math.ceil(totalCount / limit) || 1;
  return {
    page,
    limit,
    totalCount,
    totalPages,
    hasNextPage: page < totalPages,
    hasPrevPage: page > 1,
  };
}

/**
 * Keyset cursor pagination parser for deep feeds (O(1) seek vs O(N) skip).
 * Expects `?cursor=<ObjectId>` sorted descending by `_id`.
 */
function parseCursorPagination(query = {}, defaultLimit = 20, maxLimit = 100) {
  const rawLimit = parseInt(query.limit, 10) || defaultLimit;
  const limit = Math.min(maxLimit, Math.max(1, rawLimit));
  const rawCursor = typeof query.cursor === "string" ? query.cursor.trim() : "";
  const hasValidCursor = Boolean(rawCursor && mongoose.Types.ObjectId.isValid(rawCursor));
  return {
    cursor: hasValidCursor ? new mongoose.Types.ObjectId(rawCursor) : null,
    limit,
    hasCursor: Boolean(rawCursor),
  };
}

function buildCursorMeta(docs = [], limit = 20) {
  const hasNextPage = docs.length > limit;
  const sliced = hasNextPage ? docs.slice(0, limit) : docs;
  const last = sliced[sliced.length - 1];
  const nextCursor = hasNextPage && last?._id ? String(last._id) : null;
  return {
    items: sliced,
    pagination: {
      limit,
      hasNextPage,
      nextCursor,
    },
  };
}

module.exports = {
  parsePagination,
  buildPaginationMeta,
  parseCursorPagination,
  buildCursorMeta,
};
