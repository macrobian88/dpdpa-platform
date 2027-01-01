-- =============================================================================
-- verify-permissions.sql
-- =============================================================================
-- Post-deployment security verification. Deployment MUST fail if any test fails.
-- Run by superuser after deploy-views.sql.
--
-- Usage (CI/CD):
--   psql -h $DB_HOST -U postgres -d $DB_NAME -v ON_ERROR_STOP=1 -f verify-permissions.sql
--
-- Deployment order:
--   1. bootstrap-roles.sql
--   2. sequelize-cli db:migrate
--   3. deploy-privileges.sql
--   4. deploy-views.sql
--   5. verify-permissions.sql (this file)
-- =============================================================================

\set ON_ERROR_STOP on

DO $$
DECLARE
  _result boolean;
  _count  integer;
  _owner  text;
BEGIN
  RAISE NOTICE '=== DPDPA Permission Verification Suite ===';

  -- =========================================================================
  -- 1. app_user: denied SELECT on activity_logs
  -- =========================================================================
  RAISE NOTICE 'TEST 1: app_user SELECT from activity_logs → denied';
  SELECT has_table_privilege('app_user', 'activity_logs', 'SELECT') INTO _result;
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_user has SELECT on activity_logs';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 2. app_user: denied INSERT on frameworks (SELECT-only)
  -- =========================================================================
  RAISE NOTICE 'TEST 2: app_user INSERT into frameworks → denied';
  SELECT has_table_privilege('app_user', 'frameworks', 'INSERT') INTO _result;
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_user has INSERT on frameworks';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 3. app_user: denied DELETE on auth_events (INSERT+SELECT only)
  -- =========================================================================
  RAISE NOTICE 'TEST 3: app_user DELETE from auth_events → denied';
  SELECT has_table_privilege('app_user', 'auth_events', 'DELETE') INTO _result;
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_user has DELETE on auth_events';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 4. app_user: has SELECT on v_org_activity_logs (via app_activity_reader)
  -- =========================================================================
  RAISE NOTICE 'TEST 4: app_user SELECT on v_org_activity_logs → allowed';
  SELECT has_table_privilege('app_user', 'v_org_activity_logs', 'SELECT') INTO _result;
  IF NOT _result THEN
    RAISE EXCEPTION 'FAIL: app_user cannot SELECT from v_org_activity_logs';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 5. app_user: has SELECT on v_org_tenant_map (cold-start cache warming)
  -- =========================================================================
  RAISE NOTICE 'TEST 5: app_user SELECT on v_org_tenant_map → allowed';
  SELECT has_table_privilege('app_user', 'v_org_tenant_map', 'SELECT') INTO _result;
  IF NOT _result THEN
    RAISE EXCEPTION 'FAIL: app_user cannot SELECT from v_org_tenant_map';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 6. app_migrator: denied SELECT on audits (no runtime access)
  -- =========================================================================
  RAISE NOTICE 'TEST 6: app_migrator SELECT from audits → denied';
  SELECT has_table_privilege('app_migrator', 'audits', 'SELECT') INTO _result;
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_migrator has SELECT on audits';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 7. app_migrator: cannot SET ROLE app_view_owner
  -- =========================================================================
  RAISE NOTICE 'TEST 7: app_migrator SET ROLE app_view_owner → denied';
  SELECT pg_has_role('app_migrator', 'app_view_owner', 'SET') INTO _result;
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_migrator can SET ROLE app_view_owner';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 8. app_migrator: can SET ROLE app_schema_owner (INHERIT FALSE)
  -- =========================================================================
  RAISE NOTICE 'TEST 8: app_migrator SET ROLE app_schema_owner → allowed';
  SELECT pg_has_role('app_migrator', 'app_schema_owner', 'SET') INTO _result;
  IF NOT _result THEN
    RAISE EXCEPTION 'FAIL: app_migrator cannot SET ROLE app_schema_owner';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 9. app_reporting: denied SELECT on v_all_activity_logs
  -- =========================================================================
  RAISE NOTICE 'TEST 9: app_reporting SELECT on v_all_activity_logs → denied';
  SELECT has_table_privilege('app_reporting', 'v_all_activity_logs', 'SELECT') INTO _result;
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_reporting has SELECT on v_all_activity_logs';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 10. app_reporting: allowed SELECT on v_compliance_scores
  -- =========================================================================
  RAISE NOTICE 'TEST 10: app_reporting SELECT on v_compliance_scores → allowed';
  SELECT has_table_privilege('app_reporting', 'v_compliance_scores', 'SELECT') INTO _result;
  IF NOT _result THEN
    RAISE EXCEPTION 'FAIL: app_reporting cannot SELECT from v_compliance_scores';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 11. app_reporting: allowed SELECT on v_audit_summary
  -- =========================================================================
  RAISE NOTICE 'TEST 11: app_reporting SELECT on v_audit_summary → allowed';
  SELECT has_table_privilege('app_reporting', 'v_audit_summary', 'SELECT') INTO _result;
  IF NOT _result THEN
    RAISE EXCEPTION 'FAIL: app_reporting cannot SELECT from v_audit_summary';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 12. app_reporting: allowed SELECT on v_query_stats
  -- =========================================================================
  RAISE NOTICE 'TEST 12: app_reporting SELECT on v_query_stats → allowed';
  SELECT has_table_privilege('app_reporting', 'v_query_stats', 'SELECT') INTO _result;
  IF NOT _result THEN
    RAISE EXCEPTION 'FAIL: app_reporting cannot SELECT from v_query_stats';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 13. app_platform_audit: allowed SELECT on v_all_activity_logs
  -- =========================================================================
  RAISE NOTICE 'TEST 13: app_platform_audit SELECT on v_all_activity_logs → allowed';
  SELECT has_table_privilege('app_platform_audit', 'v_all_activity_logs', 'SELECT') INTO _result;
  IF NOT _result THEN
    RAISE EXCEPTION 'FAIL: app_platform_audit cannot SELECT from v_all_activity_logs';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 14. app_platform_audit: denied SELECT on v_compliance_scores
  -- =========================================================================
  RAISE NOTICE 'TEST 14: app_platform_audit SELECT on v_compliance_scores → denied';
  SELECT has_table_privilege('app_platform_audit', 'v_compliance_scores', 'SELECT') INTO _result;
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_platform_audit has SELECT on v_compliance_scores';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 15. app_user: denied ALTER/DROP on tenant-scoped tables
  -- =========================================================================
  RAISE NOTICE 'TEST 15: app_user ALTER TABLE / DROP TABLE → denied (not owner)';
  SELECT has_table_privilege('app_user', 'audits', 'TRIGGER') INTO _result;
  -- TRIGGER privilege approximates DDL access; no direct ALTER check in pg
  -- Ownership check is the real guard:
  SELECT tableowner INTO _owner FROM pg_tables WHERE tablename = 'audits' AND schemaname = 'public';
  IF _owner = 'app_user' THEN
    RAISE EXCEPTION 'FAIL: audits is owned by app_user (should be app_schema_owner)';
  END IF;
  RAISE NOTICE '  PASS (audits owned by %)', _owner;

  -- =========================================================================
  -- 16. All tenant-scoped tables owned by app_schema_owner
  -- =========================================================================
  RAISE NOTICE 'TEST 16: All application tables owned by app_schema_owner';
  SELECT COUNT(*) INTO _count
  FROM pg_tables
  WHERE schemaname = 'public'
    AND tablename NOT LIKE 'pg_%'
    AND tablename NOT IN ('SequelizeMeta')
    AND tableowner != 'app_schema_owner';
  IF _count > 0 THEN
    RAISE EXCEPTION 'FAIL: % tables not owned by app_schema_owner', _count;
  END IF;
  RAISE NOTICE '  PASS (all tables owned by app_schema_owner)';

  -- =========================================================================
  -- 17. app_schema_owner: NOLOGIN
  -- =========================================================================
  RAISE NOTICE 'TEST 17: app_schema_owner NOLOGIN';
  SELECT rolcanlogin INTO _result FROM pg_roles WHERE rolname = 'app_schema_owner';
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_schema_owner can login';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 18. app_view_owner: NOLOGIN
  -- =========================================================================
  RAISE NOTICE 'TEST 18: app_view_owner NOLOGIN';
  SELECT rolcanlogin INTO _result FROM pg_roles WHERE rolname = 'app_view_owner';
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_view_owner can login';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 19. All views owned by app_view_owner
  -- =========================================================================
  RAISE NOTICE 'TEST 19: All views owned by app_view_owner';
  SELECT COUNT(*) INTO _count
  FROM pg_views
  WHERE schemaname = 'public'
    AND viewname LIKE 'v_%'
    AND viewowner != 'app_view_owner';
  IF _count > 0 THEN
    RAISE EXCEPTION 'FAIL: % views not owned by app_view_owner', _count;
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 20. RLS enabled on all tenant-scoped tables
  -- =========================================================================
  RAISE NOTICE 'TEST 20: RLS enabled on all tenant-scoped tables';
  SELECT COUNT(*) INTO _count
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN (
      'organizations', 'org_audit_log', 'audits', 'audit_assignees',
      'audit_responses', 'audit_response_answers', 'audit_evidence',
      'audit_events', 'audit_section_delegates', 'audit_signoffs',
      'audit_schedules', 'queries', 'query_messages', 'query_attachments',
      'remediation_items', 'notifications', 'notification_preferences',
      'scheduled_reports', 'tenant_settings', 'tenant_branding',
      'tenant_query_templates', 'tenant_evidence_templates'
    )
    AND NOT c.relrowsecurity;
  IF _count > 0 THEN
    RAISE EXCEPTION 'FAIL: % tenant-scoped tables do not have RLS enabled', _count;
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 21. FORCE RLS enabled on all tenant-scoped tables
  -- =========================================================================
  RAISE NOTICE 'TEST 21: FORCE RLS enabled on all tenant-scoped tables';
  SELECT COUNT(*) INTO _count
  FROM pg_class c
  JOIN pg_namespace n ON n.oid = c.relnamespace
  WHERE n.nspname = 'public'
    AND c.relname IN (
      'organizations', 'org_audit_log', 'audits', 'audit_assignees',
      'audit_responses', 'audit_response_answers', 'audit_evidence',
      'audit_events', 'audit_section_delegates', 'audit_signoffs',
      'audit_schedules', 'queries', 'query_messages', 'query_attachments',
      'remediation_items', 'notifications', 'notification_preferences',
      'scheduled_reports', 'tenant_settings', 'tenant_branding',
      'tenant_query_templates', 'tenant_evidence_templates'
    )
    AND NOT c.relforcerowsecurity;
  IF _count > 0 THEN
    RAISE EXCEPTION 'FAIL: % tenant-scoped tables do not have FORCE RLS', _count;
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 22. app_user: denied UPDATE on frameworks
  -- =========================================================================
  RAISE NOTICE 'TEST 22: app_user UPDATE on frameworks → denied';
  SELECT has_table_privilege('app_user', 'frameworks', 'UPDATE') INTO _result;
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_user has UPDATE on frameworks';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 23. app_user: denied DELETE on frameworks
  -- =========================================================================
  RAISE NOTICE 'TEST 23: app_user DELETE on frameworks → denied';
  SELECT has_table_privilege('app_user', 'frameworks', 'DELETE') INTO _result;
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_user has DELETE on frameworks';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 24. app_user: has full DML on tenant-scoped tables (spot check: audits)
  -- =========================================================================
  RAISE NOTICE 'TEST 24: app_user full DML on audits → allowed';
  SELECT has_table_privilege('app_user', 'audits', 'SELECT') INTO _result;
  IF NOT _result THEN RAISE EXCEPTION 'FAIL: app_user missing SELECT on audits'; END IF;
  SELECT has_table_privilege('app_user', 'audits', 'INSERT') INTO _result;
  IF NOT _result THEN RAISE EXCEPTION 'FAIL: app_user missing INSERT on audits'; END IF;
  SELECT has_table_privilege('app_user', 'audits', 'UPDATE') INTO _result;
  IF NOT _result THEN RAISE EXCEPTION 'FAIL: app_user missing UPDATE on audits'; END IF;
  SELECT has_table_privilege('app_user', 'audits', 'DELETE') INTO _result;
  IF NOT _result THEN RAISE EXCEPTION 'FAIL: app_user missing DELETE on audits'; END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 25. app_reporting: no DML on any base table (spot check)
  -- =========================================================================
  RAISE NOTICE 'TEST 25: app_reporting no access to base tables';
  SELECT has_table_privilege('app_reporting', 'audits', 'SELECT') INTO _result;
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_reporting has SELECT on audits base table';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 26. app_platform_audit: no access to base audit tables
  -- =========================================================================
  RAISE NOTICE 'TEST 26: app_platform_audit no access to audits base table';
  SELECT has_table_privilege('app_platform_audit', 'audits', 'SELECT') INTO _result;
  IF _result THEN
    RAISE EXCEPTION 'FAIL: app_platform_audit has SELECT on audits base table';
  END IF;
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 27. Fail-closed functions exist
  -- =========================================================================
  RAISE NOTICE 'TEST 27: safe_current_tenant_id() exists';
  PERFORM safe_current_tenant_id();
  RAISE NOTICE '  PASS';

  RAISE NOTICE 'TEST 28: safe_current_org_id() exists';
  PERFORM safe_current_org_id();
  RAISE NOTICE '  PASS';

  -- =========================================================================
  -- 29. safe_current_tenant_id() returns nil UUID when not set (fail-closed)
  -- =========================================================================
  RAISE NOTICE 'TEST 29: safe_current_tenant_id() returns nil UUID when not set';
  IF safe_current_tenant_id() != '00000000-0000-0000-0000-000000000000'::uuid THEN
    RAISE EXCEPTION 'FAIL: safe_current_tenant_id() did not return nil UUID when unset';
  END IF;
  RAISE NOTICE '  PASS';

  RAISE NOTICE '';
  RAISE NOTICE '=== All 29 permission verification tests PASSED ===';
END
$$;
