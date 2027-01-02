-- =============================================================================
-- deploy-views.sql
-- =============================================================================
-- Run by superuser AFTER deploy-privileges.sql.
-- All views owned by app_view_owner (NOLOGIN, BYPASSRLS).
-- Views execute with owner's privileges, so they can aggregate across tenants.
-- Uses security_barrier on all views to prevent information leakage.
--
-- Usage (CI/CD only):
--   psql -h $DB_HOST -U $DB_USER_DEPLOYER -d $DB_NAME -f deploy-views.sql
--
-- Deployment order:
--   1. bootstrap-roles.sql
--   2. sequelize-cli db:migrate
--   3. deploy-privileges.sql
--   4. deploy-views.sql (this file)
--   5. verify-permissions.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- Grant app_view_owner SELECT on base tables needed by views (idempotent)
-- ---------------------------------------------------------------------------
GRANT SELECT ON audits, audit_responses, queries, organizations, activity_logs, framework_controls TO app_view_owner;

-- ---------------------------------------------------------------------------
-- Reporting views (aggregate-only — no individual record IDs or row-level data)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW v_compliance_scores WITH (security_barrier) AS
SELECT
  ar.tenant_id,
  fc.section_id,
  COUNT(*) FILTER (WHERE ar.status = 'compliant') AS compliant_count,
  COUNT(*) AS total_count
FROM audit_responses ar
JOIN framework_controls fc ON fc.id = ar.control_id
GROUP BY ar.tenant_id, fc.section_id;

CREATE OR REPLACE VIEW v_audit_summary WITH (security_barrier) AS
SELECT
  tenant_id,
  status,
  includes_sdf,
  COUNT(*) AS audit_count,
  MIN(audit_period_start) AS earliest_period,
  MAX(audit_period_end) AS latest_period
FROM audits
GROUP BY tenant_id, status, includes_sdf;

CREATE OR REPLACE VIEW v_query_stats WITH (security_barrier) AS
SELECT
  tenant_id,
  status,
  priority,
  escalation_level,
  COUNT(*) AS query_count,
  AVG(EXTRACT(EPOCH FROM (closed_at - created_at))) AS avg_resolution_seconds
FROM queries
GROUP BY tenant_id, status, priority, escalation_level;

-- ---------------------------------------------------------------------------
-- Org-scoped activity log view (database-enforced org isolation)
-- Without context, safe_current_org_id() returns a never-matching UUID → zero rows.
-- Omits details, ip_address, user_agent (sensitive).
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW v_org_activity_logs WITH (security_barrier) AS
SELECT
  id,
  org_id,
  user_id,
  action,
  entity_type,
  entity_id,
  created_at
FROM activity_logs
WHERE org_id = safe_current_org_id();

-- ---------------------------------------------------------------------------
-- Org→tenant mapping view (cold-start cache warming)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW v_org_tenant_map WITH (security_barrier) AS
SELECT id, tenant_id FROM organizations;

-- ---------------------------------------------------------------------------
-- Platform admin view — all columns, all tenants
-- Used by platform audit service via platformAuditDb (app_platform_audit).
-- NOT accessible by app_reporting.
-- ---------------------------------------------------------------------------

CREATE OR REPLACE VIEW v_all_activity_logs WITH (security_barrier) AS
SELECT
  id,
  org_id,
  user_id,
  action,
  entity_type,
  entity_id,
  details,
  ip_address,
  user_agent,
  created_at
FROM activity_logs;

-- ---------------------------------------------------------------------------
-- Transfer ownership to app_view_owner
-- (superuser created the views above, now transfers to app_view_owner)
-- ---------------------------------------------------------------------------

ALTER VIEW v_compliance_scores OWNER TO app_view_owner;
ALTER VIEW v_audit_summary OWNER TO app_view_owner;
ALTER VIEW v_query_stats OWNER TO app_view_owner;
ALTER VIEW v_org_activity_logs OWNER TO app_view_owner;
ALTER VIEW v_org_tenant_map OWNER TO app_view_owner;
ALTER VIEW v_all_activity_logs OWNER TO app_view_owner;

-- ---------------------------------------------------------------------------
-- Grant SELECT to appropriate roles (each role gets ONLY its designated views)
-- ---------------------------------------------------------------------------

GRANT SELECT ON v_compliance_scores, v_audit_summary, v_query_stats TO app_reporting;
GRANT SELECT ON v_all_activity_logs TO app_platform_audit;
GRANT SELECT ON v_org_activity_logs TO app_activity_reader;
GRANT SELECT ON v_org_tenant_map TO app_user;

-- ---------------------------------------------------------------------------
-- Revoke base table access from non-runtime roles
-- ---------------------------------------------------------------------------

REVOKE ALL ON audits, audit_responses, queries, organizations, activity_logs,
  audit_evidence, audit_assignees, audit_response_answers, remediation_items,
  audit_section_delegates, audit_signoffs, audit_events, query_messages,
  query_attachments, notifications, notification_preferences, tenant_settings,
  tenant_branding, org_audit_log, audit_schedules, scheduled_reports,
  tenant_query_templates, tenant_evidence_templates
FROM app_reporting;

REVOKE ALL ON audits, audit_responses, queries, organizations, activity_logs, framework_controls
FROM app_migrator;

REVOKE ALL ON audits, audit_responses, queries, organizations, activity_logs, framework_controls
FROM app_platform_audit;
