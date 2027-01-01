import winston from 'winston';
import env from '../config/env.js';

const { combine, timestamp, json, colorize, simple, errors } = winston.format;

/**
 * Application logger configured with Winston.
 * Uses JSON format in production, colorized simple format in development.
 * @type {winston.Logger}
 */
const logger = winston.createLogger({
  level: env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: combine(
    errors({ stack: true }),
    timestamp({ format: 'YYYY-MM-DD HH:mm:ss' }),
    json()
  ),
  defaultMeta: { service: 'dpdpa-backend' },
  transports: [
    new winston.transports.Console({
      format:
        env.NODE_ENV === 'development'
          ? combine(colorize(), simple())
          : combine(timestamp(), json()),
    }),
  ],
});

export default logger;
