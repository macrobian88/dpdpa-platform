import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/db.js';
import env from '../config/env.js';
import logger from '../utils/logger.js';

const OTP_LENGTH = 6;
const OTP_EXPIRY_MINUTES = env.OTP_EXPIRY_MINUTES || 10;
const OTP_MAX_ATTEMPTS = 5;
const BCRYPT_ROUNDS = 10;

/**
 * Finds a user by email (platform-level query, no RLS).
 * @param {string} email
 * @returns {Promise<{id: string, email: string, phone: string|null, name: string, status: string, is_platform_admin: boolean}|null>}
 */
export async function findUserByEmail(email) {
  const [user] = await sequelize.query(
    `SELECT id, email, phone, name, status, is_platform_admin FROM users WHERE email = :email`,
    { replacements: { email: email.toLowerCase() }, type: QueryTypes.SELECT }
  );
  return user || null;
}

/**
 * Finds a user by phone number (platform-level query, no RLS).
 * @param {string} phone
 * @returns {Promise<{id: string, email: string, phone: string|null, name: string, status: string, is_platform_admin: boolean}|null>}
 */
export async function findUserByPhone(phone) {
  const [user] = await sequelize.query(
    `SELECT id, email, phone, name, status, is_platform_admin FROM users WHERE phone = :phone`,
    { replacements: { phone }, type: QueryTypes.SELECT }
  );
  return user || null;
}

/**
 * Generates a 6-digit OTP, hashes it, and stores it in otp_tokens.
 * Invalidates any previous unused OTPs for this user.
 * @param {string} userId
 * @param {'email'|'sms'} type
 * @returns {Promise<string>} The plain-text OTP (for sending)
 */
export async function createOtp(userId, type = 'email') {
  const otp = crypto.randomInt(100000, 999999).toString();
  const otpHash = await bcrypt.hash(otp, BCRYPT_ROUNDS);
  const expiresAt = new Date(Date.now() + OTP_EXPIRY_MINUTES * 60 * 1000);

  await sequelize.query(
    `UPDATE otp_tokens SET used = TRUE WHERE user_id = :userId AND used = FALSE`,
    { replacements: { userId } }
  );

  await sequelize.query(
    `INSERT INTO otp_tokens (id, user_id, otp_hash, type, expires_at)
     VALUES (gen_random_uuid(), :userId, :otpHash, :type, :expiresAt)`,
    { replacements: { userId, otpHash, type, expiresAt: expiresAt.toISOString() } }
  );

  return otp;
}

/**
 * Verifies an OTP for a user. Increments attempts on each call.
 * Returns the OTP record ID on success or null on failure.
 * @param {string} userId
 * @param {string} otp - The plain-text OTP to verify
 * @returns {Promise<string|null>} OTP token ID on success, null on failure
 */
export async function verifyOtp(userId, otp) {
  const [otpRecord] = await sequelize.query(
    `SELECT id, otp_hash, attempts, expires_at
     FROM otp_tokens
     WHERE user_id = :userId AND used = FALSE AND expires_at > NOW()
     ORDER BY created_at DESC LIMIT 1`,
    { replacements: { userId }, type: QueryTypes.SELECT }
  );

  if (!otpRecord) {
    return null;
  }

  await sequelize.query(
    `UPDATE otp_tokens SET attempts = attempts + 1 WHERE id = :id`,
    { replacements: { id: otpRecord.id } }
  );

  if (otpRecord.attempts >= OTP_MAX_ATTEMPTS) {
    await sequelize.query(
      `UPDATE otp_tokens SET used = TRUE WHERE id = :id`,
      { replacements: { id: otpRecord.id } }
    );
    return null;
  }

  const isValid = await bcrypt.compare(otp, otpRecord.otp_hash);
  if (!isValid) {
    return null;
  }

  await sequelize.query(
    `UPDATE otp_tokens SET used = TRUE WHERE id = :id`,
    { replacements: { id: otpRecord.id } }
  );

  return otpRecord.id;
}

/**
 * Loads user memberships (platform-level, no RLS).
 * @param {string} userId
 * @returns {Promise<Array<{orgId: string, role: string}>>}
 */
export async function loadMemberships(userId) {
  return sequelize.query(
    `SELECT organization_id AS "orgId", role FROM user_memberships WHERE user_id = :userId`,
    { replacements: { userId }, type: QueryTypes.SELECT }
  );
}

/**
 * Generates a JWT access token.
 * @param {string} userId
 * @returns {string}
 */
export function generateAccessToken(userId) {
  return jwt.sign(
    { sub: userId },
    env.JWT_SECRET,
    { expiresIn: env.JWT_ACCESS_EXPIRY }
  );
}

/**
 * Generates a refresh token, hashes it, and stores it.
 * @param {string} userId
 * @param {string} ipAddress
 * @param {object|null} deviceInfo
 * @returns {Promise<{token: string, id: string}>} The plain-text token and its record ID
 */
export async function createRefreshToken(userId, ipAddress, deviceInfo = null) {
  const token = crypto.randomBytes(40).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);

  const [row] = await sequelize.query(
    `INSERT INTO refresh_tokens (id, user_id, token_hash, expires_at, device_info, ip_address)
     VALUES (gen_random_uuid(), :userId, :tokenHash, :expiresAt, :deviceInfo, :ipAddress)
     RETURNING id`,
    {
      replacements: {
        userId,
        tokenHash,
        expiresAt: expiresAt.toISOString(),
        deviceInfo: deviceInfo ? JSON.stringify(deviceInfo) : null,
        ipAddress,
      },
      type: QueryTypes.SELECT,
    }
  );

  return { token, id: row.id };
}

/**
 * Validates and rotates a refresh token. Returns new tokens on success.
 * @param {string} token - The plain-text refresh token
 * @param {string} ipAddress
 * @returns {Promise<{accessToken: string, refreshToken: string, userId: string}|null>}
 */
export async function rotateRefreshToken(token, ipAddress) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');

  const [record] = await sequelize.query(
    `SELECT id, user_id, expires_at, revoked
     FROM refresh_tokens
     WHERE token_hash = :tokenHash`,
    { replacements: { tokenHash }, type: QueryTypes.SELECT }
  );

  if (!record || record.revoked || new Date(record.expires_at) < new Date()) {
    if (record && !record.revoked) {
      logger.warn(`Expired refresh token used by user ${record.user_id}`);
    }
    return null;
  }

  await sequelize.query(
    `UPDATE refresh_tokens SET revoked = TRUE WHERE id = :id`,
    { replacements: { id: record.id } }
  );

  const accessToken = generateAccessToken(record.user_id);
  const { token: refreshToken } = await createRefreshToken(record.user_id, ipAddress);

  return { accessToken, refreshToken, userId: record.user_id };
}

/**
 * Revokes all refresh tokens for a user.
 * @param {string} userId
 * @returns {Promise<void>}
 */
export async function revokeAllRefreshTokens(userId) {
  await sequelize.query(
    `UPDATE refresh_tokens SET revoked = TRUE WHERE user_id = :userId AND revoked = FALSE`,
    { replacements: { userId } }
  );
}

/**
 * Revokes a specific refresh token by its plain-text value.
 * @param {string} token
 * @returns {Promise<void>}
 */
export async function revokeRefreshToken(token) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  await sequelize.query(
    `UPDATE refresh_tokens SET revoked = TRUE WHERE token_hash = :tokenHash`,
    { replacements: { tokenHash } }
  );
}

/**
 * Activates a user who is in 'invited' status (first login).
 * @param {string} userId
 * @returns {Promise<void>}
 */
export async function activateUser(userId) {
  await sequelize.query(
    `UPDATE users SET status = 'active', updated_at = NOW() WHERE id = :userId AND status = 'invited'`,
    { replacements: { userId } }
  );
}
