import archiver from 'archiver';
import { PassThrough } from 'node:stream';
import { Op } from 'sequelize';
import { withTenantTransaction, withOrgTransaction } from '../services/tenantContext.js';
import Organization from '../models/Organization.js';
import OrgExport from '../models/OrgExport.js';
import UserMembership from '../models/UserMembership.js';
import User from '../models/User.js';
import OrgAuditLog from '../models/OrgAuditLog.js';
import Audit from '../models/Audit.js';
import Query from '../models/Query.js';
import { uploadToS3 } from '../utils/s3.js';
import logger from '../utils/logger.js';

const EXPORT_EXPIRY_DAYS = 7;
const DOWNLOAD_EXPIRY_HOURS = 24;

/**
 * BullMQ processor for org data export.
 * Runs ALL queries via withTenantTransaction to ensure RLS enforcement.
 * Collects org data, zips it, uploads to S3 under tenants/{tenant_id}/exports/.
 * @param {import('bullmq').Job} job - Job containing { exportId, orgId, tenantId, initiatedBy }
 */
export default async function orgExportProcessor(job) {
  const { exportId, orgId, tenantId } = job.data;

  logger.info(`Processing org export ${exportId} for org ${orgId}`);

  try {
    await updateExportStatus(exportId, tenantId, 'processing');

    const exportData = await collectExportData(orgId, tenantId);
    const zipBuffer = await createZipArchive(exportData);

    const s3Key = `tenants/${tenantId}/exports/${exportId}.zip`;
    await uploadToS3({
      buffer: zipBuffer,
      key: s3Key,
      contentType: 'application/zip',
    });

    const expiresAt = new Date(Date.now() + EXPORT_EXPIRY_DAYS * 24 * 60 * 60 * 1000);

    await withTenantTransaction(tenantId, async (transaction) => {
      await OrgExport.update(
        {
          status: 'completed',
          s3Key,
          fileSize: zipBuffer.length,
          expiresAt,
        },
        { where: { id: exportId, tenantId }, transaction },
      );
    });

    logger.info(`Org export ${exportId} completed — ${zipBuffer.length} bytes → ${s3Key}`);
  } catch (error) {
    logger.error(`Org export ${exportId} failed:`, error.message);

    try {
      await withTenantTransaction(tenantId, async (transaction) => {
        await OrgExport.update(
          { status: 'failed', errorMessage: error.message },
          { where: { id: exportId, tenantId }, transaction },
        );
      });
    } catch (updateErr) {
      logger.error(`Failed to mark export ${exportId} as failed:`, updateErr.message);
    }

    throw error;
  }
}

/**
 * @param {string} exportId
 * @param {string} tenantId
 * @param {'processing'|'completed'|'failed'} status
 */
async function updateExportStatus(exportId, tenantId, status) {
  await withTenantTransaction(tenantId, async (transaction) => {
    await OrgExport.update({ status }, { where: { id: exportId, tenantId }, transaction });
  });
}

/**
 * Collects all exportable data for an org within tenant-scoped transactions.
 * @param {string} orgId
 * @param {string} tenantId
 * @returns {Promise<object>}
 */
async function collectExportData(orgId, tenantId) {
  const orgData = await withTenantTransaction(tenantId, async (transaction) => {
    const org = await Organization.findByPk(orgId, {
      attributes: { exclude: ['tenantId'] },
      transaction,
    });
    return org?.toJSON() ?? {};
  });

  const usersData = await collectOrgUsers(orgId);

  const activityLogs = await collectActivityLogs(orgId, tenantId);

  const auditsData = await withTenantTransaction(tenantId, async (transaction) => {
    const rows = await Audit.findAll({
      where: { organizationId: orgId },
      transaction,
    });
    return rows.map((r) => r.toJSON());
  });

  const queriesData = await withTenantTransaction(tenantId, async (transaction) => {
    const rows = await Query.findAll({
      where: { organizationId: orgId },
      transaction,
    });
    return rows.map((r) => r.toJSON());
  });

  return {
    organization: orgData,
    users: usersData,
    activityLogs,
    audits: auditsData,
    queries: queriesData,
  };
}

/**
 * Collects org users via memberships. Excludes platform-admin-only fields.
 * UserMembership is platform-level (NO RLS), so no withTenantTransaction.
 * @param {string} orgId
 * @returns {Promise<Array>}
 */
async function collectOrgUsers(orgId) {
  const memberships = await UserMembership.findAll({
    where: { organizationId: orgId },
    include: [{
      model: User,
      as: 'user',
      attributes: ['id', 'name', 'email', 'phone', 'status', 'createdAt'],
    }],
  });

  return memberships.map((m) => ({
    userId: m.userId,
    role: m.role,
    assignedAt: m.createdAt,
    name: m.user?.name ?? null,
    email: m.user?.email ?? null,
    phone: m.user?.phone ?? null,
    status: m.user?.status ?? null,
  }));
}

/**
 * Collects org activity logs via the org-scoped view.
 * Uses withOrgTransaction so safe_current_org_id() is set for v_org_activity_logs.
 * @param {string} orgId
 * @param {string} tenantId
 * @returns {Promise<Array>}
 */
async function collectActivityLogs(orgId, tenantId) {
  try {
    return await withOrgTransaction(tenantId, orgId, async (transaction) => {
      const { sequelize } = await import('../config/db.js');
      const [rows] = await sequelize.query(
        `SELECT * FROM v_org_activity_logs ORDER BY created_at DESC LIMIT 10000`,
        { transaction },
      );
      return rows;
    });
  } catch {
    logger.warn(`No activity logs view available for org ${orgId}, skipping`);
    return [];
  }
}

/**
 * Creates a zip archive buffer from the export data.
 * @param {object} data
 * @returns {Promise<Buffer>}
 */
async function createZipArchive(data) {
  return new Promise((resolve, reject) => {
    const archive = archiver('zip', { zlib: { level: 9 } });
    const chunks = [];
    const passthrough = new PassThrough();

    passthrough.on('data', (chunk) => chunks.push(chunk));
    passthrough.on('end', () => resolve(Buffer.concat(chunks)));
    passthrough.on('error', reject);

    archive.pipe(passthrough);
    archive.on('error', reject);

    archive.append(JSON.stringify(data.organization, null, 2), { name: 'export/organization.json' });
    archive.append(JSON.stringify(data.users, null, 2), { name: 'export/users.json' });
    archive.append(JSON.stringify(data.activityLogs, null, 2), { name: 'export/activity-logs.json' });
    archive.append(JSON.stringify(data.queries, null, 2), { name: 'export/queries.json' });

    if (data.audits.length > 0) {
      for (const audit of data.audits) {
        archive.append(
          JSON.stringify(audit, null, 2),
          { name: `export/audits/audit-${audit.id}.json` },
        );
      }
    }

    archive.finalize();
  });
}

export { DOWNLOAD_EXPIRY_HOURS };
