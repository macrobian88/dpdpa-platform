import { testConnection } from '../config/db.js';
import { testRedisConnection } from '../config/redis.js';
import { testS3Connection } from '../utils/s3.js';

/**
 * Runs connectivity checks against DB, Redis, and S3.
 * @returns {Promise<{ status: string, checks: object }>}
 */
export async function checkHealth() {
  const [db, redis, s3] = await Promise.allSettled([
    testConnection(),
    testRedisConnection(),
    testS3Connection(),
  ]);

  const checks = {
    database: db.status === 'fulfilled' && db.value ? 'ok' : 'fail',
    redis: redis.status === 'fulfilled' && redis.value ? 'ok' : 'fail',
    s3: s3.status === 'fulfilled' && s3.value ? 'ok' : 'fail',
  };

  const allHealthy = Object.values(checks).every((v) => v === 'ok');

  return {
    status: allHealthy ? 'healthy' : 'degraded',
    checks,
    timestamp: new Date().toISOString(),
  };
}
