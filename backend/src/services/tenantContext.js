import { sequelize } from '../config/db.js';

/**
 * Wraps a callback in a Sequelize managed transaction with tenant context.
 * Sets set_config('app.current_tenant_id', tenantId, true) on the transaction's connection
 * so PostgreSQL RLS policies (via safe_current_tenant_id()) see the correct tenant.
 *
 * All queries inside the callback MUST use the provided transaction object.
 *
 * @param {string} tenantId - The tenant ID to set for RLS
 * @param {(transaction: import('sequelize').Transaction, sequelize: import('sequelize').Sequelize) => Promise<T>} callback
 * @returns {Promise<T>}
 * @template T
 */
export async function withTenantTransaction(tenantId, callback) {
  return sequelize.transaction(async (transaction) => {
    await sequelize.query(
      `SELECT set_config('app.current_tenant_id', :tenantId, true)`,
      { replacements: { tenantId }, transaction }
    );

    return callback(transaction, sequelize);
  });
}

/**
 * Wraps a callback in a Sequelize managed transaction with both tenant and org context.
 * Sets both app.current_tenant_id and app.current_org_id for RLS and view-level isolation.
 * Use when querying views that depend on safe_current_org_id() (e.g., v_org_activity_logs).
 *
 * @param {string} tenantId - The tenant ID for RLS
 * @param {string} orgId - The org ID for org-scoped views
 * @param {(transaction: import('sequelize').Transaction) => Promise<T>} callback
 * @returns {Promise<T>}
 * @template T
 */
export async function withOrgTransaction(tenantId, orgId, callback) {
  return sequelize.transaction(async (transaction) => {
    await sequelize.query(
      `SELECT set_config('app.current_tenant_id', :tenantId, true),
              set_config('app.current_org_id', :orgId, true)`,
      { replacements: { tenantId, orgId }, transaction }
    );

    return callback(transaction);
  });
}
