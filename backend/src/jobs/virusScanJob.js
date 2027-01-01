import logger from '../utils/logger.js';

/**
 * BullMQ processor for virus/malware scanning of uploaded files.
 * @param {import('bullmq').Job} job - Job containing { s3Key, originalName }
 */
export default async function virusScanProcessor(job) {
  logger.info(`Scanning file: ${job.data.originalName} (${job.data.s3Key})`);
  // TODO: Download from S3, scan with ClamAV or API, update file status
}
