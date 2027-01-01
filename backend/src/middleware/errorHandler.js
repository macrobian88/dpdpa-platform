import logger from '../utils/logger.js';
import env from '../config/env.js';

/**
 * Global error-handling middleware.
 * Logs the error and returns a structured JSON response.
 * In production, internal details are hidden.
 * @param {Error} err
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} _next
 */
export function errorHandler(err, req, res, _next) {
  const correlationId = req.correlationId || 'unknown';

  logger.error({
    message: err.message,
    stack: err.stack,
    correlationId,
    method: req.method,
    path: req.originalUrl,
  });

  const statusCode = err.statusCode || 500;
  const response = {
    error: err.isOperational ? err.message : 'Internal server error',
    correlationId,
  };

  if (env.NODE_ENV === 'development') {
    response.stack = err.stack;
  }

  res.status(statusCode).json(response);
}

/**
 * Wraps an async route handler to forward rejected promises to errorHandler.
 * @param {Function} fn - Async route handler
 * @returns {import('express').RequestHandler}
 */
export function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}
