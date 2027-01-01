import Redis from 'ioredis';
import env from './env.js';
import logger from '../utils/logger.js';

/** @type {Redis} Primary Redis client for caching and sessions */
const redis = new Redis(env.REDIS_URL, {
  maxRetriesPerRequest: 3,
  retryStrategy(times) {
    const delay = Math.min(times * 200, 2000);
    return delay;
  },
  lazyConnect: true,
});

redis.on('connect', () => logger.info('Redis connected'));
redis.on('error', (err) => logger.error('Redis error:', err.message));

/**
 * Tests Redis connectivity.
 * @returns {Promise<boolean>} True if Redis responds to PING
 */
export async function testRedisConnection() {
  try {
    await redis.connect();
    const result = await redis.ping();
    return result === 'PONG';
  } catch (error) {
    logger.error('Redis connection failed:', error.message);
    return false;
  }
}

export default redis;
