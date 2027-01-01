import { reportingDb, platformAuditDb, sequelize } from '../config/db.js';
import { QueryTypes } from 'sequelize';
import { withTenantTransaction } from './tenantContext.js';

/**
 * Cross-tenant compliance scores aggregated by tenant and section.
 * Uses reportingDb (app_reporting role) — aggregate views only.
 * @returns {Promise<Array<{tenant_id: string, section_id: string, compliant_count: number, total_count: number}>>}
 */
export async function getComplianceScores() {
  return reportingDb.query(
    'SELECT * FROM v_compliance_scores',
    { type: QueryTypes.SELECT }
  );
}

/**
 * Cross-tenant audit summary aggregated by status and SDF flag.
 * Uses reportingDb (app_reporting role) — aggregate views only.
 * @returns {Promise<Array<{tenant_id: string, status: string, includes_sdf: boolean, audit_count: number, earliest_period: string, latest_period: string}>>}
 */
export async function getAuditSummary() {
  return reportingDb.query(
    'SELECT * FROM v_audit_summary',
    { type: QueryTypes.SELECT }
  );
}

/**
 * Cross-tenant query statistics aggregated by status, priority, and escalation.
 * Uses reportingDb (app_reporting role) — aggregate views only.
 * @returns {Promise<Array<{tenant_id: string, status: string, priority: string, escalation_level: number, query_count: number, avg_resolution_seconds: number}>>}
 */
export async function getQueryStats() {
  return reportingDb.query(
    'SELECT * FROM v_query_stats',
    { type: QueryTypes.SELECT }
  );
}

/**
 * Platform-wide activity logs with full detail (all columns, all tenants).
 * Uses platformAuditDb (app_platform_audit role) — v_all_activity_logs only.
 * @param {object} [options]
 * @param {number} [options.limit=50] - Maximum rows to return
 * @param {number} [options.offset=0] - Pagination offset
 * @param {string} [options.orgId] - Filter by organization
 * @param {string} [options.action] - Filter by action type
 * @param {string} [options.startDate] - ISO date string for range start
 * @param {string} [options.endDate] - ISO date string for range end
 * @returns {Promise<{data: Array, total: number}>}
 */
export async function getActivityLogs({
  limit = 50,
  offset = 0,
  orgId,
  action,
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
  if (startDate) {
    conditions.push('created_at >= :startDate');
    replacements.startDate = startDate;
  }
  if (endDate) {
    conditions.push('created_at <= :endDate');
    replacements.endDate = endDate;
  }

  const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';

  const [countResult] = await platformAuditDb.query(
    `SELECT COUNT(*) AS total FROM v_all_activity_logs ${where}`,
    { replacements, type: QueryTypes.SELECT }
  );

  const data = await platformAuditDb.query(
    `SELECT * FROM v_all_activity_logs ${where} ORDER BY created_at DESC LIMIT :limit OFFSET :offset`,
    { replacements: { ...replacements, limit, offset }, type: QueryTypes.SELECT }
  );

  return { data, total: parseInt(countResult.total, 10) };
}

/**
 * Writes to a specific tenant's data as platform admin.
 * Uses standard sequelize (app_user) with withTenantTransaction.
 * One tenant per transaction — cross-tenant writes require separate calls.
 * @param {string} targetTenantId - The tenant to write into
 * @param {(transaction: import('sequelize').Transaction) => Promise<T>} callback
 * @returns {Promise<T>}
 * @template T
 */
export async function writeToTenant(targetTenantId, callback) {
  return withTenantTransaction(targetTenantId, callback);
}

/**
 * Lists all organizations with basic metadata (cross-tenant).
 * Uses reportingDb (app_reporting role). No row-level data.
 * @returns {Promise<Array<{tenant_id: string}>>}
 */
export async function listOrganizations() {
  return reportingDb.query(
    `SELECT tenant_id, COUNT(*) AS org_count FROM v_compliance_scores GROUP BY tenant_id`,
    { type: QueryTypes.SELECT }
  );
}
