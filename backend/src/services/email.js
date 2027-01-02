import nodemailer from 'nodemailer';
import env from '../config/env.js';
import logger from '../utils/logger.js';
import { renderEmail } from './emailTemplate.js';

let transporter;

/**
 * Returns the nodemailer transporter (lazy init).
 * @returns {import('nodemailer').Transporter}
 */
function getTransporter() {
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: env.SMTP_USER
        ? { user: env.SMTP_USER, pass: env.SMTP_PASS }
        : undefined,
    });
  }
  return transporter;
}

/**
 * Sends an OTP email using the branded otp template.
 * @param {string} to - Recipient email
 * @param {string} otp - The 6-digit OTP
 * @param {string|null} [tenantId] - Tenant ID for branding
 * @returns {Promise<void>}
 */
export async function sendOtpEmail(to, otp, tenantId = null) {
  try {
    const { html, text } = await renderEmail('otp', {
      otp,
      expiry_minutes: env.OTP_EXPIRY_MINUTES,
      subject: 'Your login verification code',
    }, tenantId);

    await getTransporter().sendMail({
      from: `"DPDPA Platform" <noreply@${env.SMTP_HOST}>`,
      to,
      subject: 'Your login verification code',
      html,
      text,
    });
    logger.info(`OTP email sent to ${to}`);
  } catch (error) {
    logger.error(`Failed to send OTP email to ${to}:`, error.message);
    throw error;
  }
}
