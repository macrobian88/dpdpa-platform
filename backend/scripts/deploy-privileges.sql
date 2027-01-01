-- =============================================================================
-- deploy-privileges.sql
-- =============================================================================
-- Explicit per-table grants for app_user. Run by superuser after every migration.
-- app_user does NOT receive blanket DML grants — each table must be listed here.
-- New tables do NOT automatically receive app_user privileges.
--
-- Usage:
--   psql -h $DB_HOST -U postgres -d $DB_NAME -f deploy-privileges.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- TENANT-SCOPED TABLES — full DML (RLS provides isolation)
-- ---------------------------------------------------------------------------

-- Organizations & org config
GRANT SELECT, INSERT, UPDATE, DELETE ON organizations TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON org_audit_log TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_settings TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_branding TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_query_templates TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON tenant_evidence_templates TO app_user;

-- Audits
GRANT SELECT, INSERT, UPDATE, DELETE ON audits TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_assignees TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_responses TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_response_answers TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_evidence TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_events TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_section_delegates TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_signoffs TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON audit_schedules TO app_user;

-- Queries
GRANT SELECT, INSERT, UPDATE, DELETE ON queries TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON query_messages TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON query_attachments TO app_user;

-- Remediation & notifications
GRANT SELECT, INSERT, UPDATE, DELETE ON remediation_items TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON notifications TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON notification_preferences TO app_user;

-- Reports
GRANT SELECT, INSERT, UPDATE, DELETE ON scheduled_reports TO app_user;

-- ---------------------------------------------------------------------------
-- PLATFORM TABLES — per-table access levels (NO RLS, sensitive data)
-- ---------------------------------------------------------------------------

-- Frameworks: read-only for app_user (managed by platform_admin via migrations/seeds)
GRANT SELECT ON frameworks TO app_user;
GRANT SELECT ON framework_sections TO app_user;
GRANT SELECT ON framework_questions TO app_user;

-- Users: read for lookups, no delete (managed via admin endpoints)
GRANT SELECT, INSERT, UPDATE ON users TO app_user;
GRANT SELECT, INSERT, UPDATE, DELETE ON user_memberships TO app_user;

-- Sessions: read + insert + update (create/invalidate sessions)
GRANT SELECT, INSERT, UPDATE ON user_sessions TO app_user;

-- IP whitelist: read-only (managed by admin)
GRANT SELECT ON user_ip_whitelist TO app_user;

-- Auth events: insert + select only (append-only log)
GRANT SELECT, INSERT ON auth_events TO app_user;

-- Activity logs: NO access for app_user (accessed via views through app_activity_reader role)
-- GRANT ... ON activity_logs TO app_user;  -- intentionally omitted

-- ---------------------------------------------------------------------------
-- SEQUENCES — handled by DEFAULT PRIVILEGES in bootstrap-roles.sql
-- ---------------------------------------------------------------------------

-- ---------------------------------------------------------------------------
-- VIEW GRANTS (applied after deploy-views.sql creates the views)
-- ---------------------------------------------------------------------------

-- org-scoped activity log view (RLS on underlying table)
-- GRANT SELECT ON v_org_activity_logs TO app_activity_reader;

-- reporting views
-- GRANT SELECT ON v_audit_summary TO app_reporting;
-- GRANT SELECT ON v_compliance_dashboard TO app_reporting;

-- platform audit view
-- GRANT SELECT ON v_all_activity_logs TO app_platform_audit;
