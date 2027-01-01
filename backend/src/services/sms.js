import axios from 'axios';
import env from '../config/env.js';
import logger from '../utils/logger.js';

/**
 * Sends an OTP via SMS using the configured SMS gateway.
 * Supports generic API (MSG91, Twilio-style, etc.) via configurable URL + API key.
 * @param {string} phone - Recipient phone number (with country code)
 * @param {string} otp - The 6-digit OTP
 * @returns {Promise<void>}
 */
export async function sendOtpSms(phone, otp) {
  if (!env.SMS_API_URL || !env.SMS_API_KEY) {
    logger.error('SMS gateway not configured (SMS_API_URL / SMS_API_KEY missing)');
    throw new Error('SMS service unavailable');
  }

  try {
    await axios.post(env.SMS_API_URL, {
      phone,
      message: `Your DPDPA Platform verification code is: ${otp}. Valid for ${env.OTP_EXPIRY_MINUTES} minutes. Do not share this code.`,
      otp,
    }, {
      headers: {
        'Authorization': `Bearer ${env.SMS_API_KEY}`,
        'Content-Type': 'application/json',
      },
      timeout: 10000,
    });
    logger.info(`OTP SMS sent to ${phone.slice(0, 4)}****`);
  } catch (error) {
    logger.error(`Failed to send OTP SMS to ${phone.slice(0, 4)}****:`, error.message);
    throw error;
  }
}
