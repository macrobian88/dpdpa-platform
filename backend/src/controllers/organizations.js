import { randomUUID } from 'node:crypto';
import { Op } from 'sequelize';
import Organization from '../models/Organization.js';
import OrgAuditLog from '../models/OrgAuditLog.js';
import UserMembership from '../models/UserMembership.js';
import Audit from '../models/Audit.js';
import { withTenantTransaction } from '../services/tenantContext.js';

/**
 * POST /api/organizations — create organization (platform_admin).
 * Root orgs: tenant_id = id. Sub-orgs: tenant_id = parent's tenant_id.
 * @type {import('express').RequestHandler}
 */
export async function createOrgHandler(req, res) {
  const {
    name, parentOrgId, industry, size, cin, gstin,
    primaryContactName, primaryContactEmail, primaryContactPhone,
    addressLine1, addressLine2, city, state, pincode,
  } = req.body;

  let tenantId;
  if (parentOrgId) {
    const parent = await Organization.findByPk(parentOrgId, { attributes: ['id', 'tenant_id'] });
    if (!parent) {
      return res.status(400).json({
        error: 'Parent organization not found',
        code: 'PARENT_ORG_NOT_FOUND',
        correlationId: req.correlationId,
      });
    }
    tenantId = parent.tenantId;
  }

  const orgId = randomUUID();
  if (!parentOrgId) {
    tenantId = orgId;
  }

  await withTenantTransaction(tenantId, async (transaction) => {
    await Organization.create({
      id: orgId,
      tenantId,
      name,
      parentOrgId: parentOrgId || null,
      industry, size, cin, gstin,
      primaryContactName, primaryContactEmail, primaryContactPhone,
      addressLine1, addressLine2, city, state, pincode,
      status: 'active',
    }, { transaction });

    await OrgAuditLog.create({
      tenantId,
      orgId,
      action: 'org_created',
      changedBy: req.user.id,
      newValues: { name, industry, size, parentOrgId },
    }, { transaction });
  });

  const org = await Organization.findByPk(orgId);
  return res.status(201).json({ data: org });
}

/**
 * GET /api/organizations — list organizations.
 * Platform admin sees all; others see only their memberships.
 * @type {import('express').RequestHandler}
 */
export async function listOrgsHandler(req, res) {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const offset = (page - 1) * limit;

  const where = {};

  if (req.query.parent_id) where.parentOrgId = req.query.parent_id;
  if (req.query.status) {
    where.status = req.query.status;
  } else if (!(req.user.isPlatformAdmin && req.query.include_deleted === 'true')) {
    where.status = { [Op.ne]: 'deleted' };
  }
  if (req.query.industry) where.industry = { [Op.iLike]: `%${req.query.industry}%` };
  if (req.query.is_sdf !== undefined) where.isSdf = req.query.is_sdf === 'true';
  if (req.query.search) {
    where.name = { [Op.iLike]: `%${req.query.search}%` };
  }

  if (!req.user.isPlatformAdmin) {
    const orgIds = req.user.memberships.map((m) => m.orgId);
    where.id = { [Op.in]: orgIds };
  }

  const { count, rows } = await Organization.findAndCountAll({
    where,
    attributes: ['id', 'name', 'parentOrgId', 'industry', 'size', 'isSdf', 'status', 'createdAt'],
    order: [['created_at', 'DESC']],
    limit,
    offset,
  });

  return res.json({
    data: rows,
    meta: {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
    },
  });
}

/**
 * GET /api/organizations/:id — org detail with counts.
 * @type {import('express').RequestHandler}
 */
export async function getOrgHandler(req, res) {
  const { id } = req.params;

  const org = await Organization.findByPk(id);
  if (!org) {
    return res.status(404).json({
      error: 'Organization not found',
      code: 'ORG_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  const [subOrgCount, userCount] = await Promise.all([
    Organization.count({ where: { parentOrgId: id } }),
    UserMembership.count({ where: { organizationId: id } }),
  ]);

  return res.json({
    data: {
      ...org.toJSON(),
      subOrgCount,
      userCount,
    },
  });
}

/**
 * PATCH /api/organizations/:id — update org details (org_admin).
 * @type {import('express').RequestHandler}
 */
export async function updateOrgHandler(req, res) {
  const { id } = req.params;

  const org = await Organization.findByPk(id);
  if (!org) {
    return res.status(404).json({
      error: 'Organization not found',
      code: 'ORG_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  const oldValues = {};
  const newValues = {};

  const UPDATABLE_FIELDS = [
    'name', 'industry', 'size', 'cin', 'gstin',
    'primaryContactName', 'primaryContactEmail', 'primaryContactPhone',
    'addressLine1', 'addressLine2', 'city', 'state', 'pincode',
  ];

  for (const field of UPDATABLE_FIELDS) {
    if (req.body[field] !== undefined && req.body[field] !== org[field]) {
      oldValues[field] = org[field];
      newValues[field] = req.body[field];
      org[field] = req.body[field];
    }
  }

  if (!Object.keys(newValues).length) {
    return res.json({ data: org });
  }

  await withTenantTransaction(org.tenantId, async (transaction) => {
    await org.save({ transaction });

    await OrgAuditLog.create({
      tenantId: org.tenantId,
      orgId: id,
      action: 'org_updated',
      changedBy: req.user.id,
      oldValues,
      newValues,
    }, { transaction });
  });

  return res.json({ data: org });
}

/**
 * PATCH /api/organizations/:id/sdf — toggle SDF status (platform_admin).
 * When enabling SDF, checks for active audits that may need SDF controls added.
 * @type {import('express').RequestHandler}
 */
export async function toggleSdfHandler(req, res) {
  const { id } = req.params;
  const { isSdf, sdfEffectiveDate } = req.body;

  const org = await Organization.findByPk(id);
  if (!org) {
    return res.status(404).json({
      error: 'Organization not found',
      code: 'ORG_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  const oldValues = { isSdf: org.isSdf, sdfEffectiveDate: org.sdfEffectiveDate };

  if (isSdf && !org.isSdf) {
    const activeAudits = await Audit.findAll({
      where: {
        organizationId: id,
        status: { [Op.in]: ['draft', 'in_progress', 'under_review'] },
        includesSdf: false,
      },
      attributes: ['id', 'title', 'status', 'frameworkId'],
    });

    if (activeAudits.length > 0) {
      await withTenantTransaction(org.tenantId, async (transaction) => {
        org.isSdf = true;
        org.sdfEffectiveDate = sdfEffectiveDate || new Date();
        await org.save({ transaction });

        await OrgAuditLog.create({
          tenantId: org.tenantId,
          orgId: id,
          action: 'sdf_enabled',
          changedBy: req.user.id,
          oldValues,
          newValues: { isSdf: true, sdfEffectiveDate: org.sdfEffectiveDate },
        }, { transaction });
      });

      return res.json({
        data: org,
        sdfDecisionRequired: true,
        activeAudits: activeAudits.map((a) => ({
          id: a.id,
          title: a.title,
          status: a.status,
          frameworkId: a.frameworkId,
        })),
        message: `${activeAudits.length} active audit(s) do not include SDF controls. Use POST /api/audits/:id/apply-sdf to add them.`,
      });
    }
  }

  await withTenantTransaction(org.tenantId, async (transaction) => {
    org.isSdf = isSdf;
    org.sdfEffectiveDate = isSdf ? (sdfEffectiveDate || new Date()) : null;
    await org.save({ transaction });

    await OrgAuditLog.create({
      tenantId: org.tenantId,
      orgId: id,
      action: isSdf ? 'sdf_enabled' : 'sdf_disabled',
      changedBy: req.user.id,
      oldValues,
      newValues: { isSdf: org.isSdf, sdfEffectiveDate: org.sdfEffectiveDate },
    }, { transaction });
  });

  return res.json({ data: org });
}
