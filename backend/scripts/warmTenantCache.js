#!/usr/bin/env node

/**
 * Cold-start cache-warming script.
 * Connects as app_user and reads from v_org_tenant_map (owned by app_view_owner
 * with BYPASSRLS, so it returns all org→tenant mappings cross-tenant).
 *
 * Populates Redis with all org→tenant mappings. Idempotent.
 * Run BEFORE the application accepts requests.
 *
 * Usage:
 *   node backend/scripts/warmTenantCache.js
 */

import { sequelize } from '../src/config/db.js';
import redis from '../src/config/redis.js';
import { bulkSetTenantMappings } from '../src/services/tenant.js';
import logger from '../src/utils/logger.js';

async function warmCache() {
  try {
    logger.info('Starting tenant cache warm-up...');

    const [results] = await sequelize.query(
      'SELECT id, tenant_id FROM v_org_tenant_map',
      { raw: true }
    );

    if (!results.length) {
      logger.info('No organizations found — cache warm-up complete (empty)');
      return;
    }

    await bulkSetTenantMappings(results);

    logger.info(`Tenant cache warm-up complete: ${results.length} org→tenant mappings loaded`);
  } catch (error) {
    logger.error('Tenant cache warm-up failed:', error.message);
    process.exitCode = 1;
  } finally {
    await sequelize.close();
    await redis.quit();
  }
}

warmCache();
