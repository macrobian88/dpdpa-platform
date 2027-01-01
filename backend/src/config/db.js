import { Sequelize } from 'sequelize';
import env from './env.js';
import logger from '../utils/logger.js';

/**
 * Creates a Sequelize instance for the given database role.
 * @param {string} username - Database username
 * @param {string} password - Database password
 * @param {object} [options] - Additional Sequelize options
 * @returns {Sequelize} Configured Sequelize instance
 */
function createSequelizeInstance(username, password, options = {}) {
  return new Sequelize(env.DB_NAME, username, password, {
    host: env.DB_HOST,
    port: env.DB_PORT,
    dialect: 'postgres',
    logging: env.NODE_ENV === 'development' ? (msg) => logger.debug(msg) : false,
    pool: {
      max: 20,
      min: 2,
      acquire: 30000,
      idle: 10000,
    },
    define: {
      underscored: true,
      timestamps: true,
    },
    ...options,
  });
}

/** Primary connection — RLS-enforced app_user role */
export const sequelize = createSequelizeInstance(env.DB_USER_APP, env.DB_PASS_APP);

/**
 * Reporting connection — aggregate-only cross-tenant reads.
 * SELECT on: v_compliance_scores, v_audit_summary, v_query_stats.
 * NO access to v_all_activity_logs or row-level data. CANNOT write.
 * Controllers MUST NOT access this — only platformAdmin service uses it.
 */
export const reportingDb = createSequelizeInstance(
  env.DB_USER_REPORTING,
  env.DB_PASS_REPORTING,
  { pool: { max: 5, min: 1 } }
);

/**
 * Platform audit connection — row-level activity logs for platform admin.
 * SELECT on v_all_activity_logs only. CANNOT write.
 * Controllers MUST NOT access this — only platformAdmin service uses it.
 */
export const platformAuditDb = createSequelizeInstance(
  env.DB_USER_PLATFORM_AUDIT,
  env.DB_PASS_PLATFORM_AUDIT,
  { pool: { max: 5, min: 1 } }
);

/**
 * Tests the primary database connection.
 * @returns {Promise<boolean>} True if connected successfully
 */
export async function testConnection() {
  try {
    await sequelize.authenticate();
    logger.info('Database connection established successfully');
    return true;
  } catch (error) {
    logger.error('Unable to connect to database:', error.message);
    return false;
  }
}

export default sequelize;
