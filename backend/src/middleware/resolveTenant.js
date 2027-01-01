import redis from '../config/redis.js';

const ORG_TENANT_MAP_KEY = 'org:tenant_map';

/**
 * Resolves tenant_id from req.orgId using Redis-cached org→tenant mapping.
 * This is ONLY an ID resolution — no tenant-scoped DB queries.
 * The actual set_config happens in service-layer withTenantTransaction.
 *
 * Must run after resolveOrg so req.orgId is available.
 * Attaches req.tenantId.
 *
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function resolveTenant(req, res, next) {
  const orgId = req.orgId;
  if (!orgId) {
    return res.status(403).json({
      error: 'Organization context not resolved',
      code: 'TENANT_ORG_MISSING',
      correlationId: req.correlationId,
    });
  }

  try {
    let tenantId = await redis.hget(ORG_TENANT_MAP_KEY, orgId);

    if (!tenantId) {
      tenantId = orgId;
    }

    req.tenantId = tenantId;
    next();
  } catch (error) {
    next(error);
  }
}
