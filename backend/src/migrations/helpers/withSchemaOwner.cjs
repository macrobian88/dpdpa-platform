/**
 * Wraps a migration callback in a dedicated connection with SET ROLE app_schema_owner.
 * Resets role in finally block; destroys connection if reset fails.
 *
 * Usage in a migration:
 *   const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');
 *   module.exports = {
 *     async up(queryInterface) {
 *       await withSchemaOwner(queryInterface, async (connection, query) => {
 *         await query('CREATE TABLE ...', { raw: true, connection });
 *       });
 *     },
 *   };
 *
 * @param {import('sequelize').QueryInterface} queryInterface
 * @param {(connection: object, query: Function) => Promise<void>} callback
 */
async function withSchemaOwner(queryInterface, callback) {
  const connection = await queryInterface.sequelize.connectionManager.getConnection({ type: 'write' });
  try {
    await queryInterface.sequelize.query('SET ROLE app_schema_owner', { raw: true, connection });

    const query = (sql, options = {}) =>
      queryInterface.sequelize.query(sql, { raw: true, ...options, connection });

    await callback(connection, query);
  } finally {
    let resetOk = false;
    try {
      await queryInterface.sequelize.query('RESET ROLE', { raw: true, connection });
      resetOk = true;
    } catch (e) {
      console.error('RESET ROLE failed, destroying connection:', e.message);
    }
    if (resetOk) {
      await queryInterface.sequelize.connectionManager.releaseConnection(connection);
    } else {
      await queryInterface.sequelize.connectionManager.pool.destroy(connection);
    }
  }
}

module.exports = { withSchemaOwner };
