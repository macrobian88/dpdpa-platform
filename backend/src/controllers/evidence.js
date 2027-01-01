import { Queue } from 'bullmq';
import { withTenantTransaction } from '../services/tenantContext.js';
import {
  listAuditEvidence,
  getEvidenceVersions,
  getCleanEvidence,
  getCleanEvidenceForDownload,
} from '../services/evidence.js';
import { getPresignedUrl } from '../utils/s3.js';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';
import logger from '../utils/logger.js';

/**
 * GET /api/audits/:auditId/evidence
 * Lists all evidence with filters and stale marking.
 */
export async function listEvidenceHandler(req, res, next) {
  try {
    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      return listAuditEvidence(req.params.auditId, {
        sectionId: req.query.section_id,
        scanStatus: req.query.scan_status,
        isStale: req.query.is_stale,
        staleThresholdMonths: req.query.stale_threshold ? parseInt(req.query.stale_threshold, 10) : undefined,
      }, transaction);
    });

    res.json({ data: result });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/evidence/:id/preview
 * Returns a pre-signed S3 URL (5 min expiry) for clean evidence only.
 */
export async function previewEvidenceHandler(req, res, next) {
  try {
    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      return getCleanEvidence(req.params.id, transaction);
    });

    if (result.error === 'Evidence not found') {
      return res.status(404).json({ error: result.error });
    }
    if (result.error === 'File is pending scan') {
      return res.status(403).json({ error: result.error });
    }

    const url = await getPresignedUrl(result.evidence.permanentPath || result.evidence.filePath, 300);
    res.json({ data: { url, fileName: result.evidence.fileName, mimeType: result.evidence.mimeType } });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/evidence/:id/versions
 * Lists all versions of an evidence file with scan_status per version.
 */
export async function versionsHandler(req, res, next) {
  try {
    const result = await withTenantTransaction(req.tenantId, async (transaction) => {
      return getEvidenceVersions(req.params.id, transaction);
    });

    if (!result) {
      return res.status(404).json({ error: 'Evidence not found' });
    }

    res.json({ data: result });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/audits/:auditId/evidence/download-all
 * Enqueues a BullMQ job to generate a zip of all clean evidence.
 */
export async function downloadAllHandler(req, res, next) {
  try {
    const evidence = await withTenantTransaction(req.tenantId, async (transaction) => {
      return getCleanEvidenceForDownload(
        req.params.auditId,
        req.query.section_id,
        transaction,
      );
    });

    if (!evidence.length) {
      return res.status(404).json({ error: 'No clean evidence files found' });
    }

    const jobId = `zip-${req.params.auditId}-${Date.now()}`;
    const reportQueue = new Queue(QUEUES.REPORT, { connection: redis });
    await reportQueue.add(jobId, {
      type: 'evidence-zip',
      auditId: req.params.auditId,
      tenantId: req.tenantId,
      sectionId: req.query.section_id || null,
      files: evidence.map((e) => ({
        key: e.permanentPath || e.filePath,
        fileName: e.fileName,
      })),
    }, { jobId });

    res.json({ data: { jobId, message: 'Zip generation started. Poll for download URL.' } });
  } catch (err) {
    next(err);
  }
}
