import nodemailer from 'nodemailer';
import env from '../config/env.js';
import logger from '../utils/logger.js';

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
 * Sends an OTP email to the given address.
 * @param {string} to - Recipient email
 * @param {string} otp - The 6-digit OTP
 * @returns {Promise<void>}
 */
export async function sendOtpEmail(to, otp) {
  try {
    await getTransporter().sendMail({
      from: `"DPDPA Platform" <noreply@${env.SMTP_HOST}>`,
      to,
      subject: 'Your login verification code',
      text: `Your verification code is: ${otp}\n\nThis code expires in ${env.OTP_EXPIRY_MINUTES} minutes.\nDo not share this code with anyone.`,
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 400px; margin: 0 auto;">
          <h2>Verification Code</h2>
          <p style="font-size: 32px; font-weight: bold; letter-spacing: 8px; color: #1E40AF;">${otp}</p>
          <p>This code expires in ${env.OTP_EXPIRY_MINUTES} minutes.</p>
          <p style="color: #666;">Do not share this code with anyone.</p>
        </div>
      `,
    });
    logger.info(`OTP email sent to ${to}`);
  } catch (error) {
    logger.error(`Failed to send OTP email to ${to}:`, error.message);
    throw error;
  }
}
