import { sendEmail } from '../utils/email.js';
import { renderEmail } from '../services/emailTemplate.js';
import logger from '../utils/logger.js';

/**
 * BullMQ processor for the email queue.
 * Supports two modes:
 *   - template: { to, subject, template, templateData, tenantId }
 *   - legacy:   { to, subject, html, text }
 * @param {import('bullmq').Job} job
 */
export default async function emailProcessor(job) {
  const { to, subject, template, templateData, tenantId, html, text } = job.data;
  logger.info(`Processing email job ${job.id} → ${to}`);

  if (template) {
    const rendered = await renderEmail(template, { ...templateData, subject }, tenantId);
    await sendEmail({ to, subject, html: rendered.html, text: rendered.text });
  } else {
    await sendEmail({ to, subject, html, text });
  }
}
