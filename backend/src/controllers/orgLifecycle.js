import { Op } from 'sequelize';
import Organization from '../models/Organization.js';
import OrgAuditLog from '../models/OrgAuditLog.js';
import UserMembership from '../models/UserMembership.js';
import User from '../models/User.js';
import { withTenantTransaction } from '../services/tenantContext.js';
import logger from '../utils/logger.js';

/**
 * Recursively collects all descendant org IDs (direct + transitive).
 * @param {string} parentId
 * @param {import('sequelize').Transaction} transaction
 * @returns {Promise<string[]>}
 */
async function collectDescendantIds(parentId, transaction) {
  const children = await Organization.findAll({
    where: { parentOrgId: parentId },
    attributes: ['id'],
    transaction,
  });

  const ids = children.map((c) => c.id);
  for (const childId of [...ids]) {
    const grandchildren = await collectDescendantIds(childId, transaction);
    ids.push(...grandchildren);
  }
  return ids;
}

/**
 * PATCH /api/organizations/:id/suspend
 * Suspends the org and all sub-orgs. Logs the change.
 * When audit/query modules exist, will also pause audits and freeze queries.
 * @type {import('express').RequestHandler}
 */
export async function suspendOrgHandler(req, res) {
  const { id } = req.params;
  const { reason } = req.body;

  const org = await Organization.findByPk(id);
  if (!org) {
    return res.status(404).json({
      error: 'Organization not found',
      code: 'ORG_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  if (org.status === 'suspended') {
    return res.status(409).json({
      error: 'Organization is already suspended',
      code: 'ORG_ALREADY_SUSPENDED',
      correlationId: req.correlationId,
    });
  }

  const now = new Date();

  await withTenantTransaction(org.tenantId, async (transaction) => {
    const descendantIds = await collectDescendantIds(id, transaction);
    const allOrgIds = [id, ...descendantIds];

    await Organization.update(
      { status: 'suspended', suspendedAt: now, suspendedReason: reason || null },
      { where: { id: { [Op.in]: allOrgIds }, status: { [Op.ne]: 'suspended' } }, transaction },
    );

    const auditLogEntries = allOrgIds.map((orgId) => ({
      tenantId: org.tenantId,
      orgId,
      action: 'org_suspended',
      changedBy: req.user.id,
      oldValues: { status: 'active' },
      newValues: { status: 'suspended', suspendedAt: now, suspendedReason: reason || null },
    }));
    await OrgAuditLog.bulkCreate(auditLogEntries, { transaction });

    // TODO: When audit module exists, pause active audits:
    // UPDATE audits SET pre_pause_status = status, status = 'paused'
    //   WHERE org_id IN (:allOrgIds) AND status IN ('in_progress', 'scheduled')
    //
    // TODO: When query module exists, freeze open queries:
    // UPDATE queries SET sla_remaining_seconds = EXTRACT(EPOCH FROM sla_deadline - NOW())
    //   WHERE org_id IN (:allOrgIds) AND status = 'open' AND sla_deadline IS NOT NULL

    // TODO: Send notification to all org users (via BullMQ email/notification queue)
    // For now, log the action
    const affectedUserCount = await UserMembership.count({
      where: { organizationId: { [Op.in]: allOrgIds } },
      transaction,
    });

    logger.info(`Org ${id} suspended (cascade: ${allOrgIds.length} orgs, ${affectedUserCount} users affected)`);
  });

  const updated = await Organization.findByPk(id);
  return res.json({
    data: updated,
    meta: { cascadedOrgs: (await collectDescendantIds(id)).length },
  });
}

/**
 * PATCH /api/organizations/:id/reactivate
 * Reactivates the org and all sub-orgs. Resumes paused audits/queries.
 * @type {import('express').RequestHandler}
 */
export async function reactivateOrgHandler(req, res) {
  const { id } = req.params;

  const org = await Organization.findByPk(id);
  if (!org) {
    return res.status(404).json({
      error: 'Organization not found',
      code: 'ORG_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  if (org.status !== 'suspended') {
    return res.status(409).json({
      error: 'Organization is not suspended',
      code: 'ORG_NOT_SUSPENDED',
      correlationId: req.correlationId,
    });
  }

  await withTenantTransaction(org.tenantId, async (transaction) => {
    const descendantIds = await collectDescendantIds(id, transaction);
    const allOrgIds = [id, ...descendantIds];

    await Organization.update(
      { status: 'active', suspendedAt: null, suspendedReason: null },
      { where: { id: { [Op.in]: allOrgIds }, status: 'suspended' }, transaction },
    );

    const auditLogEntries = allOrgIds.map((orgId) => ({
      tenantId: org.tenantId,
      orgId,
      action: 'org_reactivated',
      changedBy: req.user.id,
      oldValues: { status: 'suspended', suspendedAt: org.suspendedAt, suspendedReason: org.suspendedReason },
      newValues: { status: 'active' },
    }));
    await OrgAuditLog.bulkCreate(auditLogEntries, { transaction });

    // TODO: When audit module exists, resume paused audits:
    // UPDATE audits SET status = pre_pause_status, pre_pause_status = NULL
    //   WHERE org_id IN (:allOrgIds) AND status = 'paused'
    //
    // TODO: When query module exists, resume frozen queries:
    // UPDATE queries SET sla_deadline = NOW() + (sla_remaining_seconds * interval '1 second'),
    //                    sla_remaining_seconds = NULL
    //   WHERE org_id IN (:allOrgIds) AND status = 'open' AND sla_remaining_seconds IS NOT NULL

    const affectedUserCount = await UserMembership.count({
      where: { organizationId: { [Op.in]: allOrgIds } },
      transaction,
    });

    logger.info(`Org ${id} reactivated (cascade: ${allOrgIds.length} orgs, ${affectedUserCount} users affected)`);
  });

  const updated = await Organization.findByPk(id);
  return res.json({
    data: updated,
    meta: { cascadedOrgs: (await collectDescendantIds(id)).length },
  });
}

/**
 * DELETE /api/organizations/:id — soft delete.
 * Sets status='deleted', deleted_at=now(). Cascades to sub-orgs.
 * Removes user memberships for all affected orgs.
 * @type {import('express').RequestHandler}
 */
export async function softDeleteOrgHandler(req, res) {
  const { id } = req.params;

  const org = await Organization.findByPk(id);
  if (!org) {
    return res.status(404).json({
      error: 'Organization not found',
      code: 'ORG_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  if (org.status === 'deleted') {
    return res.status(410).json({
      error: 'Organization has already been deleted',
      code: 'ORG_ALREADY_DELETED',
      correlationId: req.correlationId,
    });
  }

  // TODO: When audit module exists, reject if active audits:
  // const activeAudits = await Audit.findAll({
  //   where: { orgId: id, status: { [Op.in]: ['in_progress', 'under_review'] } }
  // });
  // if (activeAudits.length) return res.status(400).json({
  //   error: 'Cannot delete org with active audits',
  //   code: 'ORG_HAS_ACTIVE_AUDITS',
  //   activeAudits: activeAudits.map(a => ({ id: a.id, status: a.status })),
  // });

  const now = new Date();

  let cascadeCount = 0;
  let removedMemberships = 0;

  await withTenantTransaction(org.tenantId, async (transaction) => {
    const descendantIds = await collectDescendantIds(id, transaction);
    const allOrgIds = [id, ...descendantIds];
    cascadeCount = descendantIds.length;

    await Organization.update(
      { status: 'deleted', deletedAt: now, suspendedAt: null, suspendedReason: null },
      { where: { id: { [Op.in]: allOrgIds }, status: { [Op.ne]: 'deleted' } }, transaction },
    );

    removedMemberships = await UserMembership.destroy({
      where: { organizationId: { [Op.in]: allOrgIds } },
      transaction,
    });

    const auditLogEntries = allOrgIds.map((orgId) => ({
      tenantId: org.tenantId,
      orgId,
      action: 'org_deleted',
      changedBy: req.user.id,
      oldValues: { status: org.status },
      newValues: { status: 'deleted', deletedAt: now },
    }));
    await OrgAuditLog.bulkCreate(auditLogEntries, { transaction });

    logger.info(`Org ${id} soft-deleted (cascade: ${allOrgIds.length} orgs, ${removedMemberships} memberships removed)`);
  });

  return res.json({
    data: { id, status: 'deleted', deletedAt: now },
    meta: { cascadedOrgs: cascadeCount, removedMemberships },
  });
}
