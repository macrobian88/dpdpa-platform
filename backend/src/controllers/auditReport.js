import { Queue } from 'bullmq';
import { Op } from 'sequelize';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';
import { withTenantTransaction } from '../services/tenantContext.js';
import Audit from '../models/Audit.js';
import AuditAssignee from '../models/AuditAssignee.js';
import { getPresignedUrl } from '../utils/s3.js';
import logger from '../utils/logger.js';

const reportQueue = new Queue(QUEUES.REPORT, { connection: redis });

/**
 * POST /api/audits/:id/report/pdf?type=full|executive
 * Enqueues a PDF report generation job. Returns job ID for polling.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function generateReportHandler(req, res) {
  const auditId = req.params.id;
  const type = req.query.type === 'executive' ? 'executive' : 'full';
  const tenantId = req.tenantId;

  const audit = await withTenantTransaction(tenantId, async (transaction) => {
    return Audit.findByPk(auditId, { where: { tenantId }, transaction });
  });

  if (!audit) {
    return res.status(404).json({ error: 'Audit not found', correlationId: req.correlationId });
  }

  if (!req.user.isPlatformAdmin) {
    const isAssigned = await AuditAssignee.findOne({
      where: { auditId, userId: req.user.id },
    });
    const isOrgUser = req.user.memberships?.some((m) => m.orgId === audit.organizationId);

    if (!isAssigned && !isOrgUser) {
      return res.status(403).json({ error: 'Not authorized to generate report for this audit', correlationId: req.correlationId });
    }
  }

  const cacheKey = `report:${auditId}:${type}`;
  const existing = await redis.hgetall(cacheKey);
  if (existing?.status === 'processing') {
    return res.status(202).json({
      data: { jobId: existing.jobId, status: 'processing', message: 'Report generation already in progress' },
    });
  }

  if (existing?.status === 'completed' && existing.s3Key) {
    const downloadUrl = await getPresignedUrl(existing.s3Key, 24 * 3600);
    return res.json({
      data: {
        status: 'completed',
        downloadUrl,
        fileSize: existing.fileSize ? Number(existing.fileSize) : null,
      },
    });
  }

  const job = await reportQueue.add('audit-report', {
    auditId,
    tenantId,
    type,
    requestedBy: req.user.id,
  }, {
    attempts: 2,
    backoff: { type: 'exponential', delay: 15000 },
    removeOnComplete: { age: 24 * 3600 },
    removeOnFail: { age: 24 * 3600 },
  });

  await redis.hset(cacheKey, 'status', 'queued', 'jobId', job.id);
  await redis.expire(cacheKey, 24 * 3600);

  logger.info(`Report job ${job.id} queued: ${type} report for audit ${auditId}`);

  return res.status(202).json({
    data: { jobId: job.id, status: 'queued', type },
  });
}

/**
 * GET /api/audits/:id/report/status?type=full|executive
 * Returns the current status of a report generation job.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function getReportStatusHandler(req, res) {
  const auditId = req.params.id;
  const type = req.query.type === 'executive' ? 'executive' : 'full';
  const cacheKey = `report:${auditId}:${type}`;

  const reportState = await redis.hgetall(cacheKey);
  if (!reportState || !reportState.status) {
    return res.json({ data: { status: 'not_found' } });
  }

  const result = { status: reportState.status, jobId: reportState.jobId };

  if (reportState.status === 'completed' && reportState.s3Key) {
    result.downloadUrl = await getPresignedUrl(reportState.s3Key, 24 * 3600);
    result.fileSize = reportState.fileSize ? Number(reportState.fileSize) : null;
  }

  if (reportState.status === 'failed') {
    result.error = reportState.error;
  }

  return res.json({ data: result });
}
