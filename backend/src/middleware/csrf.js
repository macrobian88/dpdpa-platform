import crypto from 'crypto';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

const CSRF_EXEMPT_PATHS = new Set([
  '/api/auth/request-otp',
  '/api/auth/verify-otp',
]);

/**
 * Generates a CSRF token and sets it as a non-httpOnly cookie.
 * Call this on successful login to initialize the CSRF cookie.
 * @param {import('express').Response} res
 * @returns {string} The generated CSRF token
 */
export function setCsrfCookie(res) {
  const token = crypto.randomBytes(32).toString('hex');
  res.cookie('csrf_token', token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'strict',
    path: '/',
    maxAge: 24 * 60 * 60 * 1000,
  });
  return token;
}

/**
 * Double-submit cookie CSRF protection.
 * On POST/PATCH/DELETE: validates X-CSRF-Token header matches csrf_token cookie.
 * Exempt: POST /api/auth/request-otp, POST /api/auth/verify-otp (no session yet).
 * Required for: POST /api/auth/refresh, POST /api/auth/logout (session exists).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export function csrfProtect(req, res, next) {
  if (SAFE_METHODS.has(req.method)) {
    return next();
  }

  if (CSRF_EXEMPT_PATHS.has(req.path)) {
    return next();
  }

  const headerToken = req.headers['x-csrf-token'];
  const cookieToken = req.cookies?.csrf_token;

  if (!headerToken || !cookieToken) {
    return res.status(403).json({
      error: 'CSRF token missing',
      code: 'CSRF_MISSING',
      correlationId: req.correlationId,
    });
  }

  if (!crypto.timingSafeEqual(Buffer.from(headerToken), Buffer.from(cookieToken))) {
    return res.status(403).json({
      error: 'CSRF token mismatch',
      code: 'CSRF_MISMATCH',
      correlationId: req.correlationId,
    });
  }

  next();
}
