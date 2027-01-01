import logger from '../utils/logger.js';

/**
 * BullMQ processor for asynchronous activity log writes.
 * Decouples audit logging from the request lifecycle.
 * @param {import('bullmq').Job} job - Job containing audit context
 */
export default async function activityLogProcessor(job) {
  logger.debug(`Logging activity: ${job.data.method} ${job.data.path}`);
  // TODO: Write to activity_logs table via platform audit connection
}
