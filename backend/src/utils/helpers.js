import { PAGINATION } from '../config/constants.js';

/**
 * Parses pagination parameters from a query object.
 * @param {object} query - Express req.query
 * @returns {{ page: number, limit: number, offset: number }}
 */
export function parsePagination(query) {
  const page = Math.max(1, parseInt(query.page, 10) || PAGINATION.DEFAULT_PAGE);
  const limit = Math.min(
    PAGINATION.MAX_LIMIT,
    Math.max(1, parseInt(query.limit, 10) || PAGINATION.DEFAULT_LIMIT)
  );
  const offset = (page - 1) * limit;
  return { page, limit, offset };
}

/**
 * Builds a standardized paginated response envelope.
 * @param {object} options
 * @param {Array} options.rows - Result rows
 * @param {number} options.count - Total row count
 * @param {number} options.page - Current page
 * @param {number} options.limit - Page size
 * @returns {object} Paginated response object
 */
export function paginatedResponse({ rows, count, page, limit }) {
  return {
    data: rows,
    meta: {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
    },
  };
}

/**
 * Creates an operational error with a status code.
 * @param {string} message - Error message
 * @param {number} statusCode - HTTP status code
 * @returns {Error}
 */
export function createError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  error.isOperational = true;
  return error;
}
