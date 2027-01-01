import { checkHealth } from '../services/healthService.js';

/**
 * GET /api/health — returns connectivity status for DB, Redis, and S3.
 * @param {import('express').Request} _req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function getHealth(_req, res, next) {
  try {
    const health = await checkHealth();
    const statusCode = health.status === 'healthy' ? 200 : 503;
    res.status(statusCode).json(health);
  } catch (error) {
    next(error);
  }
}
