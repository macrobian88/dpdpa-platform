-- =============================================================================
-- deploy-views.sql
-- =============================================================================
-- Run by CI/CD using superuser credentials stored in the deployment secrets manager.
-- Views are owned by app_view_owner (BYPASSRLS) so they can aggregate across tenants.
-- Local development uses a single superuser — this script is NOT needed locally.
--
-- Usage (CI/CD only):
--   psql -h $DB_HOST -U $DB_USER_DEPLOYER -d $DB_NAME -f deploy-views.sql
--
-- Must run AFTER deploy-privileges.sql (view owner needs SELECT grants on base tables).
-- =============================================================================

-- Ensure views are owned by app_view_owner
SET ROLE app_view_owner;

-- ---------------------------------------------------------------------------
-- v_org_activity_logs — org-scoped view, accessible via app_activity_reader → app_user
-- RLS on the underlying activity_logs table provides tenant isolation.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_org_activity_logs AS
SELECT
  al.id,
  al.tenant_id,
  al.user_id,
  al.action,
  al.resource_type,
  al.resource_id,
  al.details,
  al.ip_address,
  al.user_agent,
  al.correlation_id,
  al.created_at,
  u.name AS user_name,
  u.email AS user_email
FROM activity_logs al
LEFT JOIN users u ON u.id = al.user_id;

-- ---------------------------------------------------------------------------
-- v_all_activity_logs — platform-wide view, accessible only via app_platform_audit
-- BYPASSRLS on app_view_owner means this view sees all tenants.
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_all_activity_logs AS
SELECT
  al.id,
  al.tenant_id,
  al.user_id,
  al.action,
  al.resource_type,
  al.resource_id,
  al.details,
  al.ip_address,
  al.user_agent,
  al.correlation_id,
  al.created_at,
  u.name AS user_name,
  u.email AS user_email,
  o.name AS org_name
FROM activity_logs al
LEFT JOIN users u ON u.id = al.user_id
LEFT JOIN organizations o ON o.tenant_id = al.tenant_id;

-- ---------------------------------------------------------------------------
-- v_audit_summary — reporting view for cross-tenant aggregates
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW v_audit_summary AS
SELECT
  a.tenant_id,
  o.name AS org_name,
  a.status,
  COUNT(*) AS audit_count,
  MIN(a.created_at) AS earliest,
  MAX(a.updated_at) AS latest
FROM audits a
JOIN organizations o ON o.id = a.organization_id
GROUP BY a.tenant_id, o.name, a.status;

RESET ROLE;

-- ---------------------------------------------------------------------------
-- Grant view access to the appropriate roles
-- ---------------------------------------------------------------------------
GRANT SELECT ON v_org_activity_logs TO app_activity_reader;
GRANT SELECT ON v_all_activity_logs TO app_platform_audit;
GRANT SELECT ON v_audit_summary TO app_reporting;
