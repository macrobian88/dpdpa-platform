import crypto from 'crypto';
import redis from '../config/redis.js';
import env from '../config/env.js';

/**
 * Generates a 6-digit OTP, stores it in Redis with TTL.
 * @param {string} identifier - User email or phone used as the key
 * @returns {Promise<string>} The generated OTP
 */
export async function generateOtp(identifier) {
  const otp = crypto.randomInt(100000, 999999).toString();
  const key = `otp:${identifier}`;
  await redis.set(key, otp, 'EX', env.OTP_EXPIRY_MINUTES * 60);
  return otp;
}

/**
 * Verifies an OTP against the stored value and deletes it on success.
 * @param {string} identifier - User email or phone
 * @param {string} otp - OTP to verify
 * @returns {Promise<boolean>} True if OTP is valid
 */
export async function verifyOtp(identifier, otp) {
  const key = `otp:${identifier}`;
  const stored = await redis.get(key);
  if (stored && stored === otp) {
    await redis.del(key);
    return true;
  }
  return false;
}
