import logger from '../utils/logger.js';

/**
 * BullMQ processor for generating compliance reports.
 * @param {import('bullmq').Job} job - Job containing report parameters
 */
export default async function reportProcessor(job) {
  logger.info(`Processing report job ${job.id}: ${job.data.reportType}`);
  // TODO: Generate report, upload to S3, notify requester
}
