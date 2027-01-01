import jwt from 'jsonwebtoken';
import { QueryTypes } from 'sequelize';
import env from '../config/env.js';
import { sequelize } from '../config/db.js';

/**
 * Authenticates the request by verifying the JWT from the httpOnly access_token cookie.
 * Loads user from users table and memberships from user_memberships (both platform-level, no RLS).
 * Validates: active status, session validity, IP whitelist.
 *
 * Attaches req.user: { id, email, name, isPlatformAdmin, memberships: [{ orgId, role }], sessionId }
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function auth(req, res, next) {
  const token = req.cookies?.access_token;
  if (!token) {
    return res.status(401).json({
      error: 'Authentication required',
      code: 'AUTH_TOKEN_MISSING',
      correlationId: req.correlationId,
    });
  }

  let decoded;
  try {
    decoded = jwt.verify(token, env.JWT_SECRET);
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: 'Token expired',
        code: 'AUTH_TOKEN_EXPIRED',
        correlationId: req.correlationId,
      });
    }
    return res.status(401).json({
      error: 'Invalid token',
      code: 'AUTH_TOKEN_INVALID',
      correlationId: req.correlationId,
    });
  }

  try {
    const [user] = await sequelize.query(
      `SELECT id, email, name, status, is_platform_admin
       FROM users
       WHERE id = :userId`,
      { replacements: { userId: decoded.sub }, type: QueryTypes.SELECT }
    );

    if (!user) {
      return res.status(401).json({
        error: 'User not found',
        code: 'AUTH_USER_NOT_FOUND',
        correlationId: req.correlationId,
      });
    }

    if (user.status !== 'active') {
      return res.status(403).json({
        error: 'Account is not active',
        code: 'AUTH_ACCOUNT_INACTIVE',
        correlationId: req.correlationId,
      });
    }

    const session = await sequelize.query(
      `SELECT id, expires_at
       FROM user_sessions
       WHERE id = :sessionId AND user_id = :userId AND revoked_at IS NULL`,
      { replacements: { sessionId: decoded.sid, userId: decoded.sub }, type: QueryTypes.SELECT }
    );

    if (!session.length || new Date(session[0].expires_at) < new Date()) {
      return res.status(401).json({
        error: 'Session expired or revoked',
        code: 'AUTH_SESSION_INVALID',
        correlationId: req.correlationId,
      });
    }

    const ipWhitelist = await sequelize.query(
      `SELECT ip_address FROM user_ip_whitelist WHERE user_id = :userId`,
      { replacements: { userId: decoded.sub }, type: QueryTypes.SELECT }
    );

    if (ipWhitelist.length > 0) {
      const allowed = ipWhitelist.map((row) => row.ip_address);
      if (!allowed.includes(req.ip)) {
        return res.status(403).json({
          error: 'Access denied from this IP address',
          code: 'AUTH_IP_DENIED',
          correlationId: req.correlationId,
        });
      }
    }

    const memberships = await sequelize.query(
      `SELECT organization_id AS "orgId", role
       FROM user_memberships
       WHERE user_id = :userId AND status = 'active'`,
      { replacements: { userId: decoded.sub }, type: QueryTypes.SELECT }
    );

    req.user = {
      id: user.id,
      email: user.email,
      name: user.name,
      isPlatformAdmin: user.is_platform_admin,
      memberships,
      sessionId: decoded.sid,
    };

    next();
  } catch (error) {
    next(error);
  }
}
