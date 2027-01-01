import rateLimit from 'express-rate-limit';
import RedisStore from 'rate-limit-redis';
import redis from '../config/redis.js';

/**
 * Factory for creating rate limiter middleware backed by Redis.
 * @param {object} options
 * @param {number} options.windowMs - Time window in milliseconds
 * @param {number} options.max - Max requests per window
 * @param {Function} [options.keyGenerator] - Custom key generator (req) => string
 * @param {string} [options.message] - Custom error message
 * @returns {import('express').RequestHandler}
 */
export function createRateLimiter({ windowMs, max, keyGenerator, message } = {}) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    store: new RedisStore({
      sendCommand: (...args) => redis.call(...args),
    }),
    keyGenerator: keyGenerator || defaultKeyGenerator,
    message: {
      error: message || 'Too many requests, please try again later',
      code: 'RATE_LIMIT_EXCEEDED',
    },
  });
}

/**
 * Default key: authenticated user ID from cookie payload, else IP.
 * @param {import('express').Request} req
 * @returns {string}
 */
function defaultKeyGenerator(req) {
  return req.user?.id || req.ip;
}

/** Global limiter: 100 req/min per user or IP */
export const globalLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 100,
});

/** Auth endpoints: 10 req/15min per IP */
export const authLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 10,
  keyGenerator: (req) => req.ip,
  message: 'Too many authentication attempts, please try again later',
});

/** OTP request: 5 per 15min per email or phone */
export const otpLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  max: 5,
  keyGenerator: (req) => `otp:${req.body?.email || req.body?.phone || req.ip}`,
  message: 'Too many OTP requests, please try again later',
});

/** Upload endpoints: 20 req/min per user */
export const uploadLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 20,
  message: 'Too many upload requests, please try again later',
});

/** Report generation: 5 req/min per user */
export const reportLimiter = createRateLimiter({
  windowMs: 60 * 1000,
  max: 5,
  message: 'Too many report requests, please try again later',
});
