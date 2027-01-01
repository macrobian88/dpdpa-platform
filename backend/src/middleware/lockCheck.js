import redis from '../config/redis.js';

/**
 * Checks whether the target resource is currently locked by another operation.
 * Uses a Redis key convention: lock:<resource>:<id>
 * @param {string} resourceType - The resource type (e.g., 'request', 'consent')
 * @returns {import('express').RequestHandler}
 */
export function lockCheck(resourceType) {
  return async (req, res, next) => {
    const resourceId = req.params.id;
    if (!resourceId) return next();

    try {
      const lockKey = `lock:${resourceType}:${resourceId}`;
      const locked = await redis.get(lockKey);

      if (locked) {
        return res.status(409).json({
          error: 'Resource is currently locked by another operation',
          lockedBy: locked,
        });
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}
