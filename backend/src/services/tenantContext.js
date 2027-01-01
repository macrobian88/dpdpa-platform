import { sequelize } from '../config/db.js';

/**
 * Wraps a callback in a Sequelize managed transaction with tenant context.
 * Sets set_config('app.current_tenant_id', tenantId, true) on the transaction's connection
 * so PostgreSQL RLS policies see the correct tenant.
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
