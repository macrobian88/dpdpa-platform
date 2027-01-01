import rateLimit from 'express-rate-limit';

/**
 * Global API rate limiter — 100 requests per 15-minute window per IP.
 * @type {import('express').RequestHandler}
 */
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests, please try again later' },
});

/**
 * Stricter limiter for authentication endpoints — 10 requests per 15 minutes.
 * @type {import('express').RequestHandler}
 */
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many authentication attempts, please try again later' },
});
