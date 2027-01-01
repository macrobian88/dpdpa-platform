import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/db.js';
import redis from '../config/redis.js';
import env from '../config/env.js';
import logger from '../utils/logger.js';

const LOCKOUT_PREFIX = 'lockout:';
const LOCKOUT_TTL = 30 * 60;
const MAX_FAILURES = 10;

/**
 * Creates a user session record tied to a refresh token.
 * @param {string} userId
 * @param {string} refreshTokenId
 * @param {string} ipAddress
 * @param {object} deviceInfo - { browser, os, device_type }
 * @returns {Promise<{id: string}>}
 */
export async function createSession(userId, refreshTokenId, ipAddress, deviceInfo = {}) {
  const [session] = await sequelize.query(
    `INSERT INTO user_sessions (user_id, refresh_token_id, device_info, ip_address)
     VALUES (:userId, :refreshTokenId, :deviceInfo, :ipAddress)
     RETURNING id`,
    {
      replacements: {
        userId,
        refreshTokenId,
        deviceInfo: JSON.stringify(deviceInfo),
        ipAddress,
      },
      type: QueryTypes.SELECT,
    }
  );
  return session;
}

/**
 * Returns active session count for a user.
 * @param {string} userId
 * @returns {Promise<number>}
 */
export async function getActiveSessionCount(userId) {
  const [row] = await sequelize.query(
    `SELECT COUNT(*)::int AS count FROM user_sessions WHERE user_id = :userId AND is_active = TRUE`,
    { replacements: { userId }, type: QueryTypes.SELECT }
  );
  return row.count;
}

/**
 * Lists active sessions for a user.
 * @param {string} userId
 * @returns {Promise<Array>}
 */
export async function listActiveSessions(userId) {
  return sequelize.query(
    `SELECT id, device_info, ip_address, last_active_at, created_at
     FROM user_sessions
     WHERE user_id = :userId AND is_active = TRUE
     ORDER BY last_active_at DESC`,
    { replacements: { userId }, type: QueryTypes.SELECT }
  );
}

/**
 * Checks whether the user can start a new session.
 * @param {string} userId
 * @returns {Promise<{allowed: boolean, activeSessions?: Array}>}
 */
export async function checkSessionLimit(userId) {
  const count = await getActiveSessionCount(userId);
  if (count < env.MAX_CONCURRENT_SESSIONS) {
    return { allowed: true };
  }
  const activeSessions = await listActiveSessions(userId);
  return { allowed: false, activeSessions };
}

/**
 * Deactivates a specific session.
 * @param {string} sessionId
 * @param {string} userId
 * @returns {Promise<boolean>}
 */
export async function revokeSession(sessionId, userId) {
  const [, meta] = await sequelize.query(
    `UPDATE user_sessions SET is_active = FALSE WHERE id = :sessionId AND user_id = :userId AND is_active = TRUE`,
    { replacements: { sessionId, userId } }
  );
  return meta.rowCount > 0;
}

/**
 * Deactivates all sessions for a user.
 * @param {string} userId
 * @returns {Promise<number>} Number of sessions deactivated
 */
export async function revokeAllSessions(userId) {
  const [, meta] = await sequelize.query(
    `UPDATE user_sessions SET is_active = FALSE WHERE user_id = :userId AND is_active = TRUE`,
    { replacements: { userId } }
  );
  return meta.rowCount;
}

/**
 * Updates last_active_at for a session.
 * @param {string} sessionId
 * @returns {Promise<void>}
 */
export async function touchSession(sessionId) {
  await sequelize.query(
    `UPDATE user_sessions SET last_active_at = NOW() WHERE id = :sessionId AND is_active = TRUE`,
    { replacements: { sessionId } }
  );
}

/**
 * Checks if a session has timed out.
 * @param {string} sessionId
 * @returns {Promise<{valid: boolean, session?: object}>}
 */
export async function validateSessionActivity(sessionId) {
  const [session] = await sequelize.query(
    `SELECT id, user_id, last_active_at, is_active
     FROM user_sessions WHERE id = :sessionId`,
    { replacements: { sessionId }, type: QueryTypes.SELECT }
  );

  if (!session || !session.is_active) {
    return { valid: false };
  }

  const lastActive = new Date(session.last_active_at);
  const timeoutMs = env.SESSION_TIMEOUT_MINUTES * 60 * 1000;
  if (Date.now() - lastActive.getTime() > timeoutMs) {
    await revokeSession(sessionId, session.user_id);
    return { valid: false };
  }

  return { valid: true, session };
}

/**
 * Logs an auth event.
 * @param {object} params
 * @param {string|null} params.userId
 * @param {string} params.emailOrPhone
 * @param {string} params.eventType
 * @param {string} params.ipAddress
 * @param {string} params.userAgent
 * @param {object} [params.metadata]
 * @returns {Promise<void>}
 */
export async function logAuthEvent({ userId, emailOrPhone, eventType, ipAddress, userAgent, metadata = {} }) {
  await sequelize.query(
    `INSERT INTO auth_events (user_id, email_or_phone, event_type, ip_address, user_agent, metadata)
     VALUES (:userId, :emailOrPhone, :eventType, :ipAddress, :userAgent, :metadata)`,
    {
      replacements: {
        userId: userId || null,
        emailOrPhone,
        eventType,
        ipAddress: ipAddress || null,
        userAgent: userAgent || null,
        metadata: JSON.stringify(metadata),
      },
    }
  );
}

/**
 * Queries auth events (platform_admin only).
 * @param {object} params
 * @param {string} [params.userId]
 * @param {string} [params.eventType]
 * @param {string} [params.from] - ISO date
 * @param {string} [params.to] - ISO date
 * @param {number} [params.page]
 * @param {number} [params.limit]
 * @returns {Promise<{data: Array, meta: {total: number, page: number, limit: number, totalPages: number}}>}
 */
export async function queryAuthEvents({ userId, eventType, from, to, page = 1, limit = 20 }) {
  const conditions = [];
  const replacements = {};

  if (userId) {
    conditions.push('user_id = :userId');
    replacements.userId = userId;
  }
  if (eventType) {
    conditions.push('event_type = :eventType');
    replacements.eventType = eventType;
  }
  if (from) {
    conditions.push('created_at >= :from');
    replacements.from = from;
  }
  if (to) {
    conditions.push('created_at <= :to');
    replacements.to = to;
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countRow] = await sequelize.query(
    `SELECT COUNT(*)::int AS total FROM auth_events ${where}`,
    { replacements, type: QueryTypes.SELECT }
  );

  replacements.limit = limit;
  replacements.offset = offset;

  const data = await sequelize.query(
    `SELECT id, user_id, email_or_phone, event_type, ip_address, user_agent, metadata, created_at
     FROM auth_events ${where}
     ORDER BY created_at DESC
     LIMIT :limit OFFSET :offset`,
    { replacements, type: QueryTypes.SELECT }
  );

  const total = countRow.total;
  return {
    data,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}

/**
 * Increments failure count for an email/phone in Redis. Returns current count.
 * @param {string} identifier - email or phone
 * @returns {Promise<number>}
 */
export async function incrementFailures(identifier) {
  const key = `${LOCKOUT_PREFIX}${identifier}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, LOCKOUT_TTL);
  }
  return count;
}

/**
 * Checks if an account is locked.
 * @param {string} identifier - email or phone
 * @returns {Promise<boolean>}
 */
export async function isAccountLocked(identifier) {
  const key = `${LOCKOUT_PREFIX}${identifier}`;
  const count = await redis.get(key);
  return count !== null && parseInt(count, 10) >= MAX_FAILURES;
}

/**
 * Clears failure count on successful login.
 * @param {string} identifier - email or phone
 * @returns {Promise<void>}
 */
export async function clearFailures(identifier) {
  await redis.del(`${LOCKOUT_PREFIX}${identifier}`);
}
