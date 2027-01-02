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
import {
  checkSessionLimit,
  createSession,
  touchSession,
  revokeAllSessions,
  logAuthEvent,
  isAccountLocked,
  incrementFailures,
  clearFailures,
} from '../services/session.js';
import { sendOtpEmail } from '../services/email.js';
import { sendOtpSms } from '../services/sms.js';
import { setCsrfCookie } from '../middleware/csrf.js';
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

/** @param {import('express').Request} req */
function parseDeviceInfo(req) {
  const ua = req.get('user-agent') || '';
  return {
    browser: ua.slice(0, 100),
    os: ua.includes('Windows') ? 'Windows' : ua.includes('Mac') ? 'macOS' : ua.includes('Linux') ? 'Linux' : ua.includes('Android') ? 'Android' : ua.includes('iPhone') ? 'iOS' : 'Unknown',
    device_type: ua.includes('Mobile') || ua.includes('Android') || ua.includes('iPhone') ? 'mobile' : 'desktop',
  };
}

/**
 * POST /api/auth/request-otp
 * Accepts { email } or { phone }. Checks lockout, finds user, generates OTP,
 * sends via matching channel. Logs auth event.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function requestOtpHandler(req, res, next) {
  try {
    const { email, phone } = req.body;
    const identifier = phone || email;
    const channel = phone ? 'sms' : 'email';

    const locked = await isAccountLocked(identifier);
    if (locked) {
      await logAuthEvent({
        userId: null,
        emailOrPhone: identifier,
        eventType: 'account_locked',
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { reason: 'locked_otp_request' },
      });
      return res.status(200).json({
        message: 'If an account exists, a verification code has been sent.',
      });
    }

    const user = phone
      ? await findUserByPhone(phone)
      : await findUserByEmail(email);

    if (!user || user.status === 'inactive') {
      await logAuthEvent({
        userId: null,
        emailOrPhone: identifier,
        eventType: 'otp_requested',
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { found: false, channel },
      });
      return res.status(200).json({
        message: 'If an account exists, a verification code has been sent.',
      });
    }

    const otp = await createOtp(user.id, channel);

    if (!isProduction) {
      logger.info(`[DEV] OTP for ${identifier}: ${otp}`);
    }

    try {
      if (channel === 'sms') {
        await sendOtpSms(phone, otp);
      } else {
        await sendOtpEmail(email, otp);
      }
    } catch (sendErr) {
      logger.error(`Failed to send OTP ${channel} to ${identifier}:`, sendErr.message);
    }

    await logAuthEvent({
      userId: user.id,
      emailOrPhone: identifier,
      eventType: 'otp_requested',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      metadata: { channel },
    });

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
 * Validates OTP with lockout check, session limit check, generates tokens,
 * creates session, sets cookies, returns user profile.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function verifyOtpHandler(req, res, next) {
  try {
    const { email, phone, otp } = req.body;
    const identifier = phone || email;

    const locked = await isAccountLocked(identifier);
    if (locked) {
      await logAuthEvent({
        userId: null,
        emailOrPhone: identifier,
        eventType: 'account_locked',
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
      });
      return res.status(429).json({
        error: 'Account temporarily locked due to too many failed attempts. Try again in 30 minutes.',
        code: 'AUTH_ACCOUNT_LOCKED',
        correlationId: req.correlationId,
      });
    }

    const user = phone
      ? await findUserByPhone(phone)
      : await findUserByEmail(email);

    if (!user || user.status === 'inactive') {
      const failures = await incrementFailures(identifier);

      await logAuthEvent({
        userId: null,
        emailOrPhone: identifier,
        eventType: 'login_failed',
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { reason: 'user_not_found', failures },
      });

      if (failures >= 10) {
        await logAuthEvent({
          userId: null,
          emailOrPhone: identifier,
          eventType: 'account_locked',
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
          metadata: { failures },
        });
      }

      return res.status(401).json({
        error: 'Invalid credentials or verification code',
        code: 'AUTH_OTP_INVALID',
        correlationId: req.correlationId,
      });
    }

    const otpTokenId = await verifyOtp(user.id, otp);
    if (!otpTokenId) {
      const failures = await incrementFailures(identifier);

      await logAuthEvent({
        userId: user.id,
        emailOrPhone: identifier,
        eventType: 'login_failed',
        ipAddress: req.ip,
        userAgent: req.get('user-agent'),
        metadata: { reason: 'otp_invalid', failures },
      });

      if (failures >= 5) {
        await logAuthEvent({
          userId: user.id,
          emailOrPhone: identifier,
          eventType: 'otp_brute_force',
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
          metadata: { failures },
        });
      }

      if (failures >= 10) {
        await logAuthEvent({
          userId: user.id,
          emailOrPhone: identifier,
          eventType: 'account_locked',
          ipAddress: req.ip,
          userAgent: req.get('user-agent'),
          metadata: { failures },
        });
      }

      return res.status(401).json({
        error: 'Invalid or expired verification code',
        code: 'AUTH_OTP_INVALID',
        correlationId: req.correlationId,
      });
    }

    await logAuthEvent({
      userId: user.id,
      emailOrPhone: identifier,
      eventType: 'otp_verified',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    const sessionCheck = await checkSessionLimit(user.id);
    if (!sessionCheck.allowed) {
      return res.status(409).json({
        error: 'Maximum concurrent sessions reached',
        code: 'AUTH_SESSION_LIMIT',
        activeSessions: sessionCheck.activeSessions,
        correlationId: req.correlationId,
      });
    }

    if (user.status === 'invited') {
      await activateUser(user.id);
    }

    const accessToken = generateAccessToken(user.id);
    const { token: refreshToken, id: refreshTokenId } = await createRefreshToken(user.id, req.ip);
    const memberships = await loadMemberships(user.id);
    const deviceInfo = parseDeviceInfo(req);

    await createSession(user.id, refreshTokenId, req.ip, deviceInfo);
    await clearFailures(identifier);

    setAuthCookies(res, accessToken, refreshToken);
    setCsrfCookie(res);

    await logAuthEvent({
      userId: user.id,
      emailOrPhone: identifier,
      eventType: 'login_success',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
      metadata: { deviceInfo },
    });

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
 * Revokes refresh token, deactivates session, clears cookies, logs event.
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

    await logAuthEvent({
      userId: req.user?.id || null,
      emailOrPhone: req.user?.email || null,
      eventType: 'logout',
      ipAddress: req.ip,
      userAgent: req.get('user-agent'),
    });

    clearAuthCookies(res);

    logger.info(`User ${req.user?.id} logged out`);

    res.status(200).json({ message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
}

/**
 * GET /api/auth/heartbeat
 * Session keep-alive — updates last_active_at if session ID is in JWT claims.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function heartbeatHandler(req, res) {
  if (req.user?.sessionId) {
    await touchSession(req.user.sessionId).catch(() => {});
  }
  res.status(200).json({ ok: true });
}
