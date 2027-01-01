import {
  UniqueConstraintError,
  ForeignKeyConstraintError,
  ValidationError as SequelizeValidationError,
  DatabaseError,
} from 'sequelize';
import logger from '../utils/logger.js';
import env from '../config/env.js';

/**
 * Global error-handling middleware.
 * Logs the error with correlation ID, user ID, endpoint, and stack trace.
 * In production: returns { error, correlationId } — never exposes stack.
 * In development: includes stack trace.
 * Handles Sequelize errors with appropriate 400/409 responses.
 *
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
    userId: req.user?.id || null,
    method: req.method,
    path: req.originalUrl,
    code: err.code || null,
  });

  if (err instanceof UniqueConstraintError) {
    const fields = Object.keys(err.fields || {});
    return res.status(409).json({
      error: 'A record with this value already exists',
      code: 'UNIQUE_CONSTRAINT',
      fields,
      correlationId,
    });
  }

  if (err instanceof ForeignKeyConstraintError) {
    return res.status(400).json({
      error: 'Referenced record does not exist or cannot be removed',
      code: 'FOREIGN_KEY_CONSTRAINT',
      correlationId,
    });
  }

  if (err instanceof SequelizeValidationError) {
    const details = err.errors.map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json({
      error: 'Validation failed',
      code: 'DB_VALIDATION_FAILED',
      details,
      correlationId,
    });
  }

  if (err instanceof DatabaseError) {
    return res.status(500).json({
      error: 'A database error occurred',
      code: 'DATABASE_ERROR',
      correlationId,
    });
  }

  const statusCode = err.statusCode || 500;
  const response = {
    error: err.isOperational ? err.message : 'Internal server error',
    code: err.code || 'INTERNAL_ERROR',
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
