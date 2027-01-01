import { randomUUID } from 'node:crypto';
import { Op } from 'sequelize';
import Organization from '../models/Organization.js';
import OrgAuditLog from '../models/OrgAuditLog.js';
import { withTenantTransaction } from '../services/tenantContext.js';
import redis from '../config/redis.js';

const MAX_NESTING_DEPTH = 3;
const ORG_HIERARCHY_KEY = 'org:hierarchy';

/**
 * Walks up the parent chain to compute the depth of an org.
 * Root org = depth 1, its child = depth 2, etc.
 * @param {string} orgId
 * @returns {Promise<number>}
 */
async function getOrgDepth(orgId) {
  let depth = 0;
  let currentId = orgId;
  const visited = new Set();

  while (currentId && !visited.has(currentId)) {
    visited.add(currentId);
    depth++;
    const org = await Organization.findByPk(currentId, { attributes: ['parentOrgId'] });
    currentId = org?.parentOrgId || null;
  }

  return depth;
}

/**
 * Collects all descendant org IDs recursively from the database.
 * @param {string} parentId
 * @param {number} maxDepth
 * @param {number} [currentDepth=0]
 * @returns {Promise<Array<string>>}
 */
async function getDescendantIds(parentId, maxDepth, currentDepth = 0) {
  if (currentDepth >= maxDepth) return [];

  const children = await Organization.findAll({
    where: { parentOrgId: parentId },
    attributes: ['id'],
  });

  const ids = children.map((c) => c.id);
  for (const childId of ids) {
    const grandchildren = await getDescendantIds(childId, maxDepth, currentDepth + 1);
    ids.push(...grandchildren);
  }

  return ids;
}

/**
 * Updates the Redis org hierarchy cache (child → parent mapping).
 */
async function refreshHierarchyCache() {
  const orgs = await Organization.findAll({
    where: { parentOrgId: { [Op.ne]: null } },
    attributes: ['id', 'parentOrgId'],
  });

  const hierarchy = {};
  for (const org of orgs) {
    hierarchy[org.id] = org.parentOrgId;
  }

  await redis.set(ORG_HIERARCHY_KEY, JSON.stringify(hierarchy));
}

/**
 * POST /api/organizations/:parentId/sub-orgs
 * Create sub-org under a parent. Validates max nesting depth of 3.
 * Allowed for platform_admin or parent org_admin.
 * @type {import('express').RequestHandler}
 */
export async function createSubOrgHandler(req, res) {
  const { parentId } = req.params;

  const parent = await Organization.findByPk(parentId);
  if (!parent) {
    return res.status(404).json({
      error: 'Parent organization not found',
      code: 'PARENT_ORG_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  const parentDepth = await getOrgDepth(parentId);
  if (parentDepth >= MAX_NESTING_DEPTH) {
    return res.status(400).json({
      error: `Maximum nesting depth of ${MAX_NESTING_DEPTH} exceeded. Parent is at depth ${parentDepth}.`,
      code: 'MAX_DEPTH_EXCEEDED',
      correlationId: req.correlationId,
    });
  }

  const {
    name, industry, size, cin, gstin,
    primaryContactName, primaryContactEmail, primaryContactPhone,
    addressLine1, addressLine2, city, state, pincode,
  } = req.body;

  const orgId = randomUUID();
  const tenantId = parent.tenantId;

  await withTenantTransaction(tenantId, async (transaction) => {
    await Organization.create({
      id: orgId,
      tenantId,
      name,
      parentOrgId: parentId,
      industry, size, cin, gstin,
      primaryContactName, primaryContactEmail, primaryContactPhone,
      addressLine1, addressLine2, city, state, pincode,
      status: 'active',
    }, { transaction });

    await OrgAuditLog.create({
      tenantId,
      orgId,
      action: 'sub_org_created',
      changedBy: req.user.id,
      newValues: { name, industry, size, parentOrgId: parentId },
    }, { transaction });
  });

  await refreshHierarchyCache();

  const org = await Organization.findByPk(orgId);
  return res.status(201).json({ data: org });
}

/**
 * GET /api/organizations/:parentId/sub-orgs
 * List sub-orgs. ?depth=1 (default) for direct children, depth=0 for all descendants.
 * @type {import('express').RequestHandler}
 */
export async function listSubOrgsHandler(req, res) {
  const { parentId } = req.params;
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 20));
  const offset = (page - 1) * limit;
  const depth = parseInt(req.query.depth, 10);
  const recursive = depth === 0 || (depth > 1);

  const parent = await Organization.findByPk(parentId, { attributes: ['id'] });
  if (!parent) {
    return res.status(404).json({
      error: 'Parent organization not found',
      code: 'PARENT_ORG_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  let where;
  if (recursive) {
    const maxRecurseDepth = depth === 0 ? MAX_NESTING_DEPTH : depth;
    const descendantIds = await getDescendantIds(parentId, maxRecurseDepth);
    where = { id: { [Op.in]: descendantIds } };
  } else {
    where = { parentOrgId: parentId };
  }

  if (req.query.status) where.status = req.query.status;
  if (req.query.search) where.name = { [Op.iLike]: `%${req.query.search}%` };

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
