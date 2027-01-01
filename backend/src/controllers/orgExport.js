import { Queue } from 'bullmq';
import { Op } from 'sequelize';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';
import { withTenantTransaction } from '../services/tenantContext.js';
import { resolveTenantId } from '../services/tenant.js';
import OrgExport from '../models/OrgExport.js';
import Organization from '../models/Organization.js';
import OrgAuditLog from '../models/OrgAuditLog.js';
import { getPresignedUrl } from '../utils/s3.js';
import { DOWNLOAD_EXPIRY_HOURS } from '../jobs/orgExportJob.js';
import logger from '../utils/logger.js';

const exportQueue = new Queue(QUEUES.ORG_EXPORT, { connection: redis });

/**
 * POST /api/organizations/:orgId/export
 * Initiates an async org data export. One active export per org at a time.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function initiateExportHandler(req, res) {
  const orgId = req.params.orgId;
  const tenantId = await resolveTenantId(orgId);

  const org = await withTenantTransaction(tenantId, async (transaction) => {
    return Organization.findByPk(orgId, { transaction });
  });

  if (!org) {
    return res.status(404).json({
      error: 'Organization not found',
      code: 'ORG_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  if (org.status === 'deleted') {
    return res.status(410).json({
      error: 'Organization has been deleted',
      code: 'ORG_DELETED',
      correlationId: req.correlationId,
    });
  }

  const existingActive = await withTenantTransaction(tenantId, async (transaction) => {
    return OrgExport.findOne({
      where: {
        orgId,
        tenantId,
        status: { [Op.in]: ['pending', 'processing'] },
      },
      transaction,
    });
  });

  if (existingActive) {
    return res.status(409).json({
      error: 'An export is already in progress for this organization',
      code: 'EXPORT_ALREADY_ACTIVE',
      data: { exportId: existingActive.id, status: existingActive.status },
      correlationId: req.correlationId,
    });
  }

  const exportRecord = await withTenantTransaction(tenantId, async (transaction) => {
    const record = await OrgExport.create({
      tenantId,
      orgId,
      initiatedBy: req.user.id,
      status: 'pending',
    }, { transaction });

    await OrgAuditLog.create({
      tenantId,
      orgId,
      action: 'export_initiated',
      changedBy: req.user.id,
      newValues: { exportId: record.id },
    }, { transaction });

    return record;
  });

  await exportQueue.add('org-export', {
    exportId: exportRecord.id,
    orgId,
    tenantId,
    initiatedBy: req.user.id,
  }, {
    attempts: 2,
    backoff: { type: 'exponential', delay: 30000 },
    removeOnComplete: { age: 7 * 24 * 3600 },
    removeOnFail: { age: 7 * 24 * 3600 },
  });

  logger.info(`Export ${exportRecord.id} initiated for org ${orgId} by user ${req.user.id}`);

  return res.status(202).json({
    data: {
      exportId: exportRecord.id,
      status: 'pending',
    },
  });
}

/**
 * GET /api/organizations/:orgId/export/:exportId/status
 * Returns the current status of an export job.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function getExportStatusHandler(req, res) {
  const { orgId, exportId } = req.params;
  const tenantId = await resolveTenantId(orgId);

  const exportRecord = await withTenantTransaction(tenantId, async (transaction) => {
    return OrgExport.findOne({
      where: { id: exportId, orgId, tenantId },
      attributes: ['id', 'status', 'fileSize', 'errorMessage', 'expiresAt', 'createdAt', 'updatedAt'],
      transaction,
    });
  });

  if (!exportRecord) {
    return res.status(404).json({
      error: 'Export not found',
      code: 'EXPORT_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  return res.json({
    data: {
      exportId: exportRecord.id,
      status: exportRecord.status,
      fileSize: exportRecord.fileSize ? Number(exportRecord.fileSize) : null,
      errorMessage: exportRecord.errorMessage,
      expiresAt: exportRecord.expiresAt,
      createdAt: exportRecord.createdAt,
      updatedAt: exportRecord.updatedAt,
    },
  });
}

/**
 * GET /api/organizations/:orgId/export/:exportId/download
 * Returns a pre-signed S3 URL (24h expiry) for downloading a completed export.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function downloadExportHandler(req, res) {
  const { orgId, exportId } = req.params;
  const tenantId = await resolveTenantId(orgId);

  const exportRecord = await withTenantTransaction(tenantId, async (transaction) => {
    return OrgExport.findOne({
      where: { id: exportId, orgId, tenantId },
      transaction,
    });
  });

  if (!exportRecord) {
    return res.status(404).json({
      error: 'Export not found',
      code: 'EXPORT_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  if (exportRecord.status !== 'completed') {
    return res.status(400).json({
      error: `Export is not ready for download (status: ${exportRecord.status})`,
      code: 'EXPORT_NOT_READY',
      correlationId: req.correlationId,
    });
  }

  if (exportRecord.expiresAt && new Date(exportRecord.expiresAt) < new Date()) {
    return res.status(410).json({
      error: 'Export has expired and the file has been deleted',
      code: 'EXPORT_EXPIRED',
      correlationId: req.correlationId,
    });
  }

  const downloadUrl = await getPresignedUrl(
    exportRecord.s3Key,
    DOWNLOAD_EXPIRY_HOURS * 3600,
  );

  await withTenantTransaction(tenantId, async (transaction) => {
    await OrgAuditLog.create({
      tenantId,
      orgId,
      action: 'export_downloaded',
      changedBy: req.user.id,
      newValues: { exportId },
    }, { transaction });
  });

  logger.info(`Export ${exportId} downloaded by user ${req.user.id}`);

  return res.json({
    data: {
      downloadUrl,
      expiresIn: DOWNLOAD_EXPIRY_HOURS * 3600,
      fileSize: exportRecord.fileSize ? Number(exportRecord.fileSize) : null,
    },
  });
}
