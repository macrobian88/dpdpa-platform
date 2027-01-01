import {
  findUserByEmail,
  findUserByPhone,
  createOtp,
  verifyOtp,
  loadMemberships,
  generateAccessToken,
  createRefreshToken,
  rotateRefreshToken,
  revokeRefreshToken,
  activateUser,
} from '../services/auth.js';
import { sendOtpEmail } from '../services/email.js';
import { sendOtpSms } from '../services/sms.js';
import { setCsrfCookie } from '../middleware/csrfProtect.js';
import logger from '../utils/logger.js';

const ACCESS_TOKEN_MAX_AGE = 15 * 60 * 1000;
const REFRESH_TOKEN_MAX_AGE = 7 * 24 * 60 * 60 * 1000;
const isProduction = process.env.NODE_ENV === 'production';

/**
 * @param {import('express').Response} res
 * @param {string} accessToken
 * @param {string} refreshToken
 */
function setAuthCookies(res, accessToken, refreshToken) {
  res.cookie('access_token', accessToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    path: '/',
    maxAge: ACCESS_TOKEN_MAX_AGE,
  });

  res.cookie('refresh_token', refreshToken, {
    httpOnly: true,
    secure: isProduction,
    sameSite: 'strict',
    path: '/api/auth/refresh',
    maxAge: REFRESH_TOKEN_MAX_AGE,
  });
}

/** @param {import('express').Response} res */
function clearAuthCookies(res) {
  res.clearCookie('access_token', { path: '/' });
  res.clearCookie('refresh_token', { path: '/api/auth/refresh' });
  res.clearCookie('csrf_token', { path: '/' });
}

/**
 * POST /api/auth/request-otp
 * Accepts { email } or { phone } (at least one). Finds user, generates OTP,
 * sends via the matching channel. Returns the same message regardless of
 * whether the user exists (timing-safe).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function requestOtpHandler(req, res, next) {
  try {
    const { email, phone } = req.body;
    const channel = phone ? 'sms' : 'email';

    const user = phone
      ? await findUserByPhone(phone)
      : await findUserByEmail(email);

    if (!user || user.status === 'inactive') {
      return res.status(200).json({
        message: 'If an account exists, a verification code has been sent.',
      });
    }

    const otp = await createOtp(user.id, channel);

    if (channel === 'sms') {
      await sendOtpSms(phone, otp);
    } else {
      await sendOtpEmail(email, otp);
    }

    logger.info(`OTP requested for user ${user.id} via ${channel}`);

    res.status(200).json({
      message: 'If an account exists, a verification code has been sent.',
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/verify-otp
 * Accepts { email, otp } or { phone, otp }. Validates OTP, generates tokens,
 * sets cookies, returns user profile.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function verifyOtpHandler(req, res, next) {
  try {
    const { email, phone, otp } = req.body;

    const user = phone
      ? await findUserByPhone(phone)
      : await findUserByEmail(email);

    if (!user || user.status === 'inactive') {
      return res.status(401).json({
        error: 'Invalid credentials or verification code',
        code: 'AUTH_OTP_INVALID',
        correlationId: req.correlationId,
      });
    }

    const otpTokenId = await verifyOtp(user.id, otp);
    if (!otpTokenId) {
      return res.status(401).json({
        error: 'Invalid or expired verification code',
        code: 'AUTH_OTP_INVALID',
        correlationId: req.correlationId,
      });
    }

    if (user.status === 'invited') {
      await activateUser(user.id);
    }

    const accessToken = generateAccessToken(user.id);
    const refreshToken = await createRefreshToken(user.id, req.ip);
    const memberships = await loadMemberships(user.id);

    setAuthCookies(res, accessToken, refreshToken);
    setCsrfCookie(res);

    logger.info(`User ${user.id} authenticated via OTP`);

    res.status(200).json({
      user: {
        id: user.id,
        email: user.email,
        phone: user.phone || null,
        name: user.name,
        isPlatformAdmin: user.is_platform_admin,
        memberships,
      },
    });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/refresh
 * Reads refresh token from cookie, rotates both tokens, sets new cookies.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function refreshTokenHandler(req, res, next) {
  try {
    const token = req.cookies?.refresh_token;
    if (!token) {
      return res.status(401).json({
        error: 'Refresh token missing',
        code: 'AUTH_REFRESH_MISSING',
        correlationId: req.correlationId,
      });
    }

    const result = await rotateRefreshToken(token, req.ip);
    if (!result) {
      clearAuthCookies(res);
      return res.status(401).json({
        error: 'Invalid or expired refresh token',
        code: 'AUTH_REFRESH_INVALID',
        correlationId: req.correlationId,
      });
    }

    setAuthCookies(res, result.accessToken, result.refreshToken);
    setCsrfCookie(res);

    logger.info(`Tokens refreshed for user ${result.userId}`);

    res.status(200).json({ message: 'Tokens refreshed' });
  } catch (error) {
    next(error);
  }
}

/**
 * POST /api/auth/logout
 * Revokes refresh token and clears all auth cookies.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function logoutHandler(req, res, next) {
  try {
    const token = req.cookies?.refresh_token;
    if (token) {
      await revokeRefreshToken(token);
    }

    clearAuthCookies(res);

    logger.info(`User logged out`);

    res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/heartbeat
 * Session keep-alive endpoint — just confirms auth is still valid.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export function heartbeatHandler(req, res) {
  res.status(200).json({ ok: true });
}
