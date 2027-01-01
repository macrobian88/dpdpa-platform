import env from '../config/env.js';
import logger from './logger.js';

/**
 * Sends an SMS message via the configured SMS gateway API.
 * @param {object} options
 * @param {string} options.to - Recipient phone number (E.164 format)
 * @param {string} options.message - SMS body text
 * @returns {Promise<object>} Gateway response
 */
export async function sendSms({ to, message }) {
  try {
    const response = await fetch(env.SMS_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${env.SMS_API_KEY}`,
      },
      body: JSON.stringify({ to, message }),
    });

    if (!response.ok) {
      throw new Error(`SMS API responded with ${response.status}`);
    }

    const data = await response.json();
    logger.info(`SMS sent to ${to}`);
    return data;
  } catch (error) {
    logger.error(`Failed to send SMS to ${to}:`, error.message);
    throw error;
  }
}
