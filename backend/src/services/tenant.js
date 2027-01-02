import { sequelize } from '../config/db.js';
import redis from '../config/redis.js';
import logger from '../utils/logger.js';

const TENANT_MAP_PREFIX = 'org_tenant:';
const TENANT_MAP_TTL = 86400; // 24 hours

/**
 * Resolves the tenant ID for a given org ID from Redis cache.
 * Falls back to a direct DB query (works when connecting as superuser).
 * @param {string} orgId - The organization UUID
 * @returns {Promise<string>} The resolved tenant UUID
 */
export async function resolveTenantId(orgId) {
  const tenantId = await redis.get(`${TENANT_MAP_PREFIX}${orgId}`);
  if (tenantId) {
    return tenantId;
  }
  try {
    const rows = await sequelize.query(
      'SELECT tenant_id FROM organizations WHERE id = :orgId LIMIT 1',
      { replacements: { orgId }, type: sequelize.constructor.QueryTypes.SELECT },
    );
    if (rows.length > 0 && rows[0].tenant_id) {
      await setTenantMapping(orgId, rows[0].tenant_id);
      return rows[0].tenant_id;
    }
  } catch { /* RLS may block — fall through */ }
  return orgId;
}

/**
 * Warms the tenant cache by querying organizations directly.
 * Works in dev with superuser connection; in production use warmTenantCache.js
 * which queries v_org_tenant_map (BYPASSRLS view).
 * @returns {Promise<void>}
 */
export async function warmTenantCacheFromDb() {
  try {
    const rows = await sequelize.query(
      'SELECT id, tenant_id FROM organizations',
      { type: sequelize.constructor.QueryTypes.SELECT },
    );
    if (rows.length > 0) {
      await bulkSetTenantMappings(rows);
      logger.info(`Tenant cache warmed on startup: ${rows.length} org→tenant mappings`);
    }
  } catch (err) {
    logger.warn('Tenant cache warm-up skipped (run warmTenantCache.js manually):', err.message);
  }
}

/**
 * Sets the org→tenant mapping in Redis.
 * Call on org creation: tenant_id = parent's tenant_id (or self if root org).
 * @param {string} orgId - The organization UUID
 * @param {string} tenantId - The tenant UUID
 * @returns {Promise<void>}
 */
export async function setTenantMapping(orgId, tenantId) {
  await redis.set(`${TENANT_MAP_PREFIX}${orgId}`, tenantId, 'EX', TENANT_MAP_TTL);
}

/**
 * Removes the org→tenant mapping from Redis.
 * Call on org deletion.
 * @param {string} orgId - The organization UUID
 * @returns {Promise<void>}
 */
export async function removeTenantMapping(orgId) {
  await redis.del(`${TENANT_MAP_PREFIX}${orgId}`);
}

/**
 * Refreshes the TTL on an existing org→tenant mapping.
 * Call on every org write to prevent cache expiry while org exists.
 * @param {string} orgId - The organization UUID
 * @returns {Promise<void>}
 */
export async function refreshTenantMapping(orgId) {
  await redis.expire(`${TENANT_MAP_PREFIX}${orgId}`, TENANT_MAP_TTL);
}

/**
 * Bulk-loads all org→tenant mappings into Redis.
 * Used by warmTenantCache.js on cold-start (Redis flush, new deployment).
 * @param {Array<{id: string, tenant_id: string}>} mappings - org→tenant pairs
 * @returns {Promise<void>}
 */
export async function bulkSetTenantMappings(mappings) {
  const pipeline = redis.pipeline();
  for (const { id, tenant_id } of mappings) {
    pipeline.set(`${TENANT_MAP_PREFIX}${id}`, tenant_id, 'EX', TENANT_MAP_TTL);
  }
  await pipeline.exec();
}
