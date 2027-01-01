import { Queue } from 'bullmq';
import { sequelize } from '../config/db.js';
import AuditEvidence from '../models/AuditEvidence.js';
import { copyS3Object, deleteS3Object, getS3Object } from '../utils/s3.js';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';
import logger from '../utils/logger.js';

/**
 * BullMQ processor for virus/malware scanning of uploaded evidence files.
 * Implements quarantine-and-release: clean files are moved to permanent path,
 * infected files are deleted, scan failures are held for admin review.
 * @param {import('bullmq').Job} job - Job containing { evidenceId, tenantId, auditId, quarantinePath, fileName }
 */
export default async function virusScanProcessor(job) {
  const { evidenceId, tenantId, auditId, quarantinePath, fileName } = job.data;
  logger.info(`Scanning evidence ${evidenceId}: ${fileName}`);

  const evidence = await AuditEvidence.findByPk(evidenceId);
  if (!evidence) {
    logger.warn(`Evidence ${evidenceId} not found, skipping scan`);
    return;
  }

  if (evidence.scanStatus !== 'scanning') {
    logger.info(`Evidence ${evidenceId} already processed (${evidence.scanStatus}), skipping`);
    return;
  }

  let scanResult;
  try {
    scanResult = await performScan(quarantinePath);
  } catch (err) {
    logger.error(`Scan failed for evidence ${evidenceId}:`, err.message);
    await evidence.update({ scanStatus: 'scan_failed' });

    await enqueueNotification({
      type: 'scan_failed',
      title: 'Evidence scan failed',
      message: `Virus scan failed for "${fileName}". Platform admin review required.`,
      isPlatformAlert: true,
    });
    return;
  }

  if (scanResult === 'clean') {
    const permanentPath = `tenants/${tenantId}/evidence/${auditId}/${fileName}`;
    try {
      await copyS3Object(quarantinePath, permanentPath);
      await deleteS3Object(quarantinePath);
      await evidence.update({
        scanStatus: 'clean',
        permanentPath,
        quarantinePath: null,
        filePath: permanentPath,
      });
      logger.info(`Evidence ${evidenceId} clean — released to ${permanentPath}`);
    } catch (err) {
      logger.error(`Failed to release clean evidence ${evidenceId}:`, err.message);
      await evidence.update({ scanStatus: 'scan_failed' });
    }
  } else {
    try {
      await deleteS3Object(quarantinePath);
    } catch (err) {
      logger.error(`Failed to delete infected file ${quarantinePath}:`, err.message);
    }

    await evidence.update({
      scanStatus: 'infected',
      quarantinePath: null,
    });

    await enqueueNotification({
      type: 'evidence_infected',
      title: 'Infected file detected',
      message: `The file "${fileName}" was found to contain malware and has been removed.`,
      userId: evidence.uploadedBy,
      tenantId,
    });

    logger.warn(`Evidence ${evidenceId} INFECTED — deleted from quarantine`);
  }
}

/**
 * Performs the actual virus scan on a quarantined file.
 * In production this would call ClamAV or an API-based scanner.
 * @param {string} quarantinePath - S3 key of the quarantined file
 * @returns {Promise<'clean'|'infected'>}
 */
async function performScan(quarantinePath) {
  // Placeholder: in production, download from S3 and scan with ClamAV.
  // For now, all files pass scan.
  return 'clean';
}

/**
 * Enqueues a notification via the email queue.
 * @param {object} opts
 */
async function enqueueNotification(opts) {
  try {
    const emailQueue = new Queue(QUEUES.EMAIL, { connection: redis });
    await emailQueue.add('scan-notification', opts);
  } catch (err) {
    logger.error('Failed to enqueue scan notification:', err.message);
  }
}
