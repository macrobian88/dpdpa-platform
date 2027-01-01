import Organization from '../models/Organization.js';

/**
 * Middleware that checks whether the resolved org (req.orgId) is active.
 * If the org is suspended, returns 403 unless the user is platform_admin.
 * Must be applied AFTER resolveOrg so req.orgId is available.
 *
 * @type {import('express').RequestHandler}
 */
export async function checkOrgStatus(req, res, next) {
  if (req.user?.isPlatformAdmin) {
    return next();
  }

  if (!req.orgId) {
    return next();
  }

  try {
    const org = await Organization.findByPk(req.orgId, { attributes: ['id', 'status'] });

    if (!org) {
      return res.status(404).json({
        error: 'Organization not found',
        code: 'ORG_NOT_FOUND',
        correlationId: req.correlationId,
      });
    }

    if (org.status === 'suspended') {
      return res.status(403).json({
        error: 'Organization is suspended. Contact your administrator.',
        code: 'ORG_SUSPENDED',
        correlationId: req.correlationId,
      });
    }

    if (org.status === 'inactive') {
      return res.status(403).json({
        error: 'Organization is inactive.',
        code: 'ORG_INACTIVE',
        correlationId: req.correlationId,
      });
    }

    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Guard that rejects audit creation if the org is not active.
 * Use at the start of audit creation endpoints.
 *
 * @param {string} orgId
 * @returns {Promise<{allowed: boolean, reason?: string}>}
 */
export async function checkOrgActiveForAudit(orgId) {
  const org = await Organization.findByPk(orgId, { attributes: ['id', 'status', 'name'] });
  if (!org) {
    return { allowed: false, reason: 'Organization not found' };
  }
  if (org.status !== 'active') {
    return { allowed: false, reason: `Cannot create audit: organization "${org.name}" is ${org.status}` };
  }
  return { allowed: true };
}
