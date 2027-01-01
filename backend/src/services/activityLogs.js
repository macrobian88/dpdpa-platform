import { QueryTypes } from 'sequelize';
import { sequelize } from '../config/db.js';
import { platformAuditDb } from '../config/db.js';

/**
 * Queries org-scoped activity logs via v_org_activity_logs.
 * Sets app.current_org_id on the transaction connection so the view's
 * safe_current_org_id() filter is active. Requires the caller to have
 * validated membership in the org.
 * @param {string} orgId - Organization ID (membership pre-validated by controller)
 * @param {object} [opts]
 * @param {number} [opts.page=1]
 * @param {number} [opts.limit=20]
 * @param {string} [opts.action] - Filter by action type
 * @param {string} [opts.entityType] - Filter by entity type
 * @param {string} [opts.userId] - Filter by acting user
 * @param {string} [opts.startDate] - ISO date range start
 * @param {string} [opts.endDate] - ISO date range end
 * @returns {Promise<{data: Array, meta: {total: number, page: number, limit: number, totalPages: number}}>}
 */
export async function getOrgActivityLogs(orgId, {
  page = 1,
  limit = 20,
  action,
  entityType,
  userId,
  startDate,
  endDate,
} = {}) {
  return sequelize.transaction(async (transaction) => {
    await sequelize.query(
      `SELECT set_config('app.current_org_id', :orgId, true)`,
      { replacements: { orgId }, transaction }
    );

    const conditions = [];
    const replacements = {};

    if (action) {
      conditions.push('action = :action');
      replacements.action = action;
    }
    if (entityType) {
      conditions.push('entity_type = :entityType');
      replacements.entityType = entityType;
    }
    if (userId) {
      conditions.push('user_id = :userId');
      replacements.userId = userId;
    }
    if (startDate) {
      conditions.push('created_at >= :startDate');
      replacements.startDate = startDate;
    }
    if (endDate) {
      conditions.push('created_at <= :endDate');
      replacements.endDate = endDate;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    const offset = (page - 1) * limit;

    const [countResult] = await sequelize.query(
      `SELECT COUNT(*)::int AS total FROM v_org_activity_logs ${where}`,
      { replacements, type: QueryTypes.SELECT, transaction }
    );

    const data = await sequelize.query(
      `SELECT * FROM v_org_activity_logs ${where} ORDER BY created_at DESC LIMIT :limit OFFSET :offset`,
      { replacements: { ...replacements, limit, offset }, type: QueryTypes.SELECT, transaction }
    );

    const total = countResult?.total || 0;

    return {
      data,
      meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
    };
  });
}

/**
 * Queries platform-wide activity logs via v_all_activity_logs.
 * Uses platformAuditDb (app_platform_audit role).
 * @param {object} [opts]
 * @param {number} [opts.page=1]
 * @param {number} [opts.limit=20]
 * @param {string} [opts.orgId] - Filter by org
 * @param {string} [opts.action] - Filter by action type
 * @param {string} [opts.entityType] - Filter by entity type
 * @param {string} [opts.userId] - Filter by acting user
 * @param {string} [opts.startDate] - ISO date range start
 * @param {string} [opts.endDate] - ISO date range end
 * @returns {Promise<{data: Array, meta: {total: number, page: number, limit: number, totalPages: number}}>}
 */
export async function getPlatformActivityLogs({
  page = 1,
  limit = 20,
  orgId,
  action,
  entityType,
  userId,
  startDate,
  endDate,
} = {}) {
  const conditions = [];
  const replacements = {};

  if (orgId) {
    conditions.push('org_id = :orgId');
    replacements.orgId = orgId;
  }
  if (action) {
    conditions.push('action = :action');
    replacements.action = action;
  }
  if (entityType) {
    conditions.push('entity_type = :entityType');
    replacements.entityType = entityType;
  }
  if (userId) {
    conditions.push('user_id = :userId');
    replacements.userId = userId;
  }
  if (startDate) {
    conditions.push('created_at >= :startDate');
    replacements.startDate = startDate;
  }
  if (endDate) {
    conditions.push('created_at <= :endDate');
    replacements.endDate = endDate;
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
  const offset = (page - 1) * limit;

  const [countResult] = await platformAuditDb.query(
    `SELECT COUNT(*)::int AS total FROM v_all_activity_logs ${where}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const data = await platformAuditDb.query(
    `SELECT * FROM v_all_activity_logs ${where} ORDER BY created_at DESC LIMIT :limit OFFSET :offset`,
    { replacements: { ...replacements, limit, offset }, type: QueryTypes.SELECT }
  );

  const total = countResult?.total || 0;

  return {
    data,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}

/**
 * Exports activity logs as CSV rows for the given scope.
 * @param {'platform'|'org'} scope
 * @param {object} opts - Same filter options as the list functions
 * @returns {Promise<Array>}
 */
export async function exportActivityLogs(scope, opts = {}) {
  if (scope === 'platform') {
    const result = await getPlatformActivityLogs({ ...opts, page: 1, limit: 10000 });
    return result.data;
  }

  const result = await getOrgActivityLogs(opts.orgId, { ...opts, page: 1, limit: 10000 });
  return result.data;
}
