-- =============================================================================
-- deploy-privileges.sql
-- =============================================================================
-- Explicit per-table grants for app_user. Run by superuser after every migration.
-- app_user does NOT receive blanket DML grants — each table must be listed here.
-- New tables do NOT automatically receive app_user privileges.
-- Default privileges apply to sequences only (USAGE, SELECT — safe for blanket grant).
--
-- Usage:
--   psql -h $DB_HOST -U postgres -d $DB_NAME -f deploy-privileges.sql
--
-- Deployment order:
--   1. bootstrap-roles.sql
--   2. sequelize-cli db:migrate
--   3. deploy-privileges.sql (this file)
--   4. deploy-views.sql
--   5. verify-permissions.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- TENANT-SCOPED TABLES — full DML (RLS provides isolation)
-- ---------------------------------------------------------------------------

GRANT SELECT, INSERT, UPDATE, DELETE ON organizations TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON org_audit_log TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_settings TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_branding TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_query_templates TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_evidence_templates TO app_user;
GRANT SELECT, INSERT, UPDATE ON org_exports TO app_user;

GRANT SELECT, INSERT, UPDATE, DELETE ON audits TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_assignees TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_responses TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_response_answers TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_evidence TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_events TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_section_delegates TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_signoffs TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_schedules TO app_user;

GRANT SELECT, INSERT, UPDATE, DELETE ON queries TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON query_messages TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON query_attachments TO app_user;

GRANT SELECT, INSERT, UPDATE, DELETE ON remediation_items TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON notification_preferences TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON scheduled_reports TO app_user;

-- ---------------------------------------------------------------------------
-- PLATFORM TABLES — per-table access levels (NO RLS, sensitive data)
-- ---------------------------------------------------------------------------

-- Frameworks: full DML (platform_admin CRUD via app_user; no RLS — authorization in controller)
GRANT SELECT, INSERT, UPDATE, DELETE ON frameworks TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON framework_sections TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON framework_controls TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON control_questions TO app_user;

-- Platform templates: full DML for query templates (platform_admin CRUD via app_user; no RLS — authorization in controller)
GRANT SELECT, INSERT, UPDATE, DELETE ON platform_query_templates TO app_user;
-- Evidence templates: full DML for platform_admin CRUD via app_user (authorization in controller)
GRANT SELECT, INSERT, UPDATE, DELETE ON platform_evidence_templates TO app_user;

-- Platform settings: read-only (runtime reads for config inheritance)
GRANT SELECT ON platform_settings TO app_user;

-- Users: read + create + update (no delete — managed via admin)
GRANT SELECT, INSERT, UPDATE ON users TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_memberships TO app_user;

-- Sessions: create + read + update (invalidate sessions)
GRANT SELECT, INSERT, UPDATE ON user_sessions TO app_user;

-- IP whitelist: read-only (managed by admin)
GRANT SELECT ON user_ip_whitelist TO app_user;

-- OTP tokens: full DML (create, verify, expire)
GRANT SELECT, INSERT, UPDATE, DELETE ON otp_tokens TO app_user;

-- Refresh tokens: full DML (issue, rotate, revoke)
GRANT SELECT, INSERT, UPDATE, DELETE ON refresh_tokens TO app_user;

-- Auth events: insert + select only (append-only security log)
GRANT SELECT, INSERT ON auth_events TO app_user;

-- Outbox events: full DML (transactional outbox pattern — FOR UPDATE SKIP LOCKED)
GRANT SELECT, INSERT, UPDATE, DELETE ON outbox_events TO app_user;

-- Activity logs: NO access for app_user
-- (org reads go through v_org_activity_logs via app_activity_reader role)
-- GRANT ... ON activity_logs TO app_user;  -- intentionally omitted

-- ---------------------------------------------------------------------------
-- app_view_owner — SELECT on base tables needed by views
-- (also granted in deploy-views.sql, duplicated here for completeness)
-- ---------------------------------------------------------------------------

GRANT SELECT ON audits, audit_responses, queries, organizations, activity_logs TO app_view_owner;
