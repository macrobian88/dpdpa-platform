import { sendEmail } from '../utils/email.js';
import logger from '../utils/logger.js';

/**
 * BullMQ processor for the email queue.
 * @param {import('bullmq').Job} job - Job containing { to, subject, html, text }
 */
export default async function emailProcessor(job) {
  const { to, subject, html, text } = job.data;
  logger.info(`Processing email job ${job.id} → ${to}`);
  await sendEmail({ to, subject, html, text });
}
