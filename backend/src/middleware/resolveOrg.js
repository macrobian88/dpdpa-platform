import redis from '../config/redis.js';

const ORG_HIERARCHY_KEY = 'org:hierarchy';

/**
 * Factory that returns middleware to resolve org context from the request.
 * Extracts org ID from req.params[paramName] or req.body.organization_id.
 * Finds the user's assignment in req.user.memberships (already loaded — NO DB query).
 * For org_admin: also accepts descendant sub-orgs via Redis-cached org hierarchy.
 *
 * Attaches req.orgId and req.userOrgRole.
 * Platform admin: req.userOrgRole = 'platform_admin', req.orgId set from request.
 *
 * @param {string} [paramName='orgId'] - Route param name containing the org ID
 * @returns {import('express').RequestHandler}
 */
export function resolveOrg(paramName = 'orgId') {
  return async (req, res, next) => {
    const orgId = req.params[paramName] || req.body?.organization_id || req.query?.org_id;

    if (!orgId) {
      if (req.user.isPlatformAdmin) {
        req.userOrgRole = 'platform_admin';
        return next();
      }
      return res.status(400).json({
        error: 'Organization ID is required',
        code: 'ORG_ID_MISSING',
        correlationId: req.correlationId,
      });
    }

    if (req.user.isPlatformAdmin) {
      req.orgId = orgId;
      req.userOrgRole = 'platform_admin';
      return next();
    }

    const directMembership = req.user.memberships.find((m) => m.orgId === orgId);
    if (directMembership) {
      req.orgId = orgId;
      req.userOrgRole = directMembership.role;
      return next();
    }

    const parentMembership = await findParentMembership(req.user.memberships, orgId);
    if (parentMembership) {
      req.orgId = orgId;
      req.userOrgRole = parentMembership.role;
      return next();
    }

    return res.status(403).json({
      error: 'You do not have access to this organization',
      code: 'ORG_ACCESS_DENIED',
      correlationId: req.correlationId,
    });
  };
}

/**
 * Checks if any of the user's org_admin memberships are ancestors of the target org
 * using the Redis-cached org hierarchy.
 * @param {Array<{orgId: string, role: string}>} memberships
 * @param {string} targetOrgId
 * @returns {Promise<{orgId: string, role: string}|null>}
 */
async function findParentMembership(memberships, targetOrgId) {
  const adminMemberships = memberships.filter((m) => m.role === 'org_admin');
  if (!adminMemberships.length) return null;

  try {
    const hierarchyJson = await redis.get(ORG_HIERARCHY_KEY);
    if (!hierarchyJson) return null;

    const hierarchy = JSON.parse(hierarchyJson);

    for (const membership of adminMemberships) {
      if (isDescendant(hierarchy, membership.orgId, targetOrgId)) {
        return membership;
      }
    }
  } catch {
    return null;
  }

  return null;
}

/**
 * Walks the hierarchy map to check if targetId is a descendant of parentId.
 * @param {Record<string, string>} hierarchy - Maps child org ID → parent org ID
 * @param {string} parentId
 * @param {string} targetId
 * @returns {boolean}
 */
function isDescendant(hierarchy, parentId, targetId) {
  let current = targetId;
  const visited = new Set();

  while (current && !visited.has(current)) {
    visited.add(current);
    const parent = hierarchy[current];
    if (parent === parentId) return true;
    current = parent;
  }

  return false;
}
