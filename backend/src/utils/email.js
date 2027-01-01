import nodemailer from 'nodemailer';
import env from '../config/env.js';
import logger from './logger.js';

const transporter = nodemailer.createTransport({
  host: env.SMTP_HOST,
  port: env.SMTP_PORT,
  secure: env.SMTP_PORT === 465,
  auth: {
    user: env.SMTP_USER,
    pass: env.SMTP_PASS,
  },
});

/**
 * Sends an email using the configured SMTP transport.
 * @param {object} options
 * @param {string} options.to - Recipient email address
 * @param {string} options.subject - Email subject line
 * @param {string} options.html - HTML email body
 * @param {string} [options.text] - Plain-text fallback
 * @returns {Promise<object>} Nodemailer send result
 */
export async function sendEmail({ to, subject, html, text }) {
  try {
    const result = await transporter.sendMail({
      from: `"DPDPA Platform" <${env.SMTP_USER}>`,
      to,
      subject,
      html,
      text,
    });
    logger.info(`Email sent to ${to}: ${result.messageId}`);
    return result;
  } catch (error) {
    logger.error(`Failed to send email to ${to}:`, error.message);
    throw error;
  }
}
