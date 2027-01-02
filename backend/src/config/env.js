import { config } from 'dotenv';
import { resolve, dirname } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));

config({ path: resolve(__dirname, '../../.env') });

/** @type {Record<string, string|number|boolean>} Application environment configuration */
const env = {
  NODE_ENV: process.env.NODE_ENV || 'development',
  PORT: parseInt(process.env.PORT, 10) || 3000,

  DB_HOST: process.env.DB_HOST || 'localhost',
  DB_PORT: parseInt(process.env.DB_PORT, 10) || 5432,
  DB_NAME: process.env.DB_NAME || 'dpdpa_dev',
  DB_USER_APP: process.env.DB_USER_APP || 'app_user',
  DB_PASS_APP: process.env.DB_PASS_APP || '',
  DB_USER_REPORTING: process.env.DB_USER_REPORTING || 'app_reporting',
  DB_PASS_REPORTING: process.env.DB_PASS_REPORTING || '',
  DB_USER_PLATFORM_AUDIT: process.env.DB_USER_PLATFORM_AUDIT || 'app_platform_audit',
  DB_PASS_PLATFORM_AUDIT: process.env.DB_PASS_PLATFORM_AUDIT || '',
  DB_USER_MIGRATOR: process.env.DB_USER_MIGRATOR || 'app_migrator',
  DB_PASS_MIGRATOR: process.env.DB_PASS_MIGRATOR || '',

  REDIS_URL: process.env.REDIS_URL || 'redis://localhost:6379',

  JWT_SECRET: process.env.JWT_SECRET || 'change-me-in-production',
  JWT_ACCESS_EXPIRY: process.env.JWT_ACCESS_EXPIRY || '15m',
  JWT_REFRESH_EXPIRY: process.env.JWT_REFRESH_EXPIRY || '7d',

  OTP_EXPIRY_MINUTES: parseInt(process.env.OTP_EXPIRY_MINUTES, 10) || 10,

  SMTP_HOST: process.env.SMTP_HOST || 'localhost',
  SMTP_PORT: parseInt(process.env.SMTP_PORT, 10) || 587,
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',

  SMS_API_KEY: process.env.SMS_API_KEY || '',
  SMS_API_URL: process.env.SMS_API_URL || '',

  AWS_ACCESS_KEY_ID: process.env.AWS_ACCESS_KEY_ID || '',
  AWS_SECRET_ACCESS_KEY: process.env.AWS_SECRET_ACCESS_KEY || '',
  AWS_S3_BUCKET: process.env.AWS_S3_BUCKET || '',
  AWS_REGION: process.env.AWS_REGION || 'ap-south-1',

  FRONTEND_URL: process.env.FRONTEND_URL || 'http://localhost:5173',

  MAX_CONCURRENT_SESSIONS: parseInt(process.env.MAX_CONCURRENT_SESSIONS, 10) || 10,
  SESSION_TIMEOUT_MINUTES: parseInt(process.env.SESSION_TIMEOUT_MINUTES, 10) || 30,
};

export default env;
