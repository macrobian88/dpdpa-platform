import redis from '../config/redis.js';

const TENANT_MAP_PREFIX = 'org_tenant:';
const TENANT_MAP_TTL = 86400; // 24 hours

/**
 * Resolves the tenant ID for a given org ID from Redis cache.
 * Cache MUST be present — see warmTenantCache.js for cold-start.
 * @param {string} orgId - The organization UUID
 * @returns {Promise<string>} The resolved tenant UUID
 */
export async function resolveTenantId(orgId) {
  const tenantId = await redis.get(`${TENANT_MAP_PREFIX}${orgId}`);
  if (tenantId) {
    return tenantId;
  }
  // Fallback: orgId is the tenant (root org assumption)
  return orgId;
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
