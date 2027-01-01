import { v4 as uuidv4 } from 'uuid';

/**
 * Attaches a unique correlation ID to every request for distributed tracing.
 * Uses the incoming X-Correlation-ID header if present, otherwise generates one.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function correlationId(req, res, next) {
  const id = req.headers['x-correlation-id'] || uuidv4();
  req.correlationId = id;
  res.setHeader('X-Correlation-ID', id);
  next();
}
