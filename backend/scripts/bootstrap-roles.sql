-- =============================================================================
-- bootstrap-roles.sql
-- =============================================================================
-- Run by superuser (postgres) to create the 7 application roles.
-- Idempotent: safe to re-run.
--
-- Usage:
--   psql -h $DB_HOST -U postgres -d $DB_NAME -f bootstrap-roles.sql
-- =============================================================================

-- ---------------------------------------------------------------------------
-- 1. app_schema_owner (NOLOGIN, NO BYPASSRLS)
--    Owns all application tables and sequences.
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_schema_owner') THEN
    CREATE ROLE app_schema_owner NOLOGIN NOBYPASSRLS;
  END IF;
END $$;
COMMENT ON ROLE app_schema_owner IS 'Owns all application tables and sequences';

-- ---------------------------------------------------------------------------
-- 2. app_activity_reader (NOLOGIN, NO BYPASSRLS)
--    SELECT on v_org_activity_logs only. Granted to app_user.
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_activity_reader') THEN
    CREATE ROLE app_activity_reader NOLOGIN NOBYPASSRLS;
  END IF;
END $$;
COMMENT ON ROLE app_activity_reader IS 'SELECT on v_org_activity_logs only';

-- ---------------------------------------------------------------------------
-- 3. app_user (LOGIN, NO BYPASSRLS)
--    Runtime DML via explicit per-table grants. Member of app_activity_reader.
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_user') THEN
    CREATE ROLE app_user LOGIN NOBYPASSRLS;
  END IF;
END $$;
GRANT app_activity_reader TO app_user;
COMMENT ON ROLE app_user IS 'Runtime application role — explicit per-table DML, RLS enforced';

-- ---------------------------------------------------------------------------
-- 4. app_migrator (LOGIN, NO BYPASSRLS)
--    USAGE only on schema. DDL via SET ROLE app_schema_owner on dedicated connection.
--    Member of app_schema_owner (INHERIT FALSE).
--    NO membership in app_view_owner. Does NOT create views.
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_migrator') THEN
    CREATE ROLE app_migrator LOGIN NOBYPASSRLS;
  END IF;
END $$;
GRANT app_schema_owner TO app_migrator WITH INHERIT FALSE;
GRANT USAGE ON SCHEMA public TO app_migrator;
COMMENT ON ROLE app_migrator IS 'Runs migrations via SET ROLE app_schema_owner — USAGE only, no CREATE';

-- ---------------------------------------------------------------------------
-- 5. app_view_owner (NOLOGIN, BYPASSRLS)
--    Owns all views. SELECT-only on specific base tables.
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_view_owner') THEN
    CREATE ROLE app_view_owner NOLOGIN BYPASSRLS;
  END IF;
END $$;
COMMENT ON ROLE app_view_owner IS 'Owns all views — BYPASSRLS so views can aggregate across tenants';

-- ---------------------------------------------------------------------------
-- 6. app_reporting (LOGIN, NO BYPASSRLS)
--    SELECT on aggregate-only reporting views.
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_reporting') THEN
    CREATE ROLE app_reporting LOGIN NOBYPASSRLS;
  END IF;
END $$;
COMMENT ON ROLE app_reporting IS 'SELECT on reporting views only — cross-tenant aggregates';

-- ---------------------------------------------------------------------------
-- 7. app_platform_audit (LOGIN, NO BYPASSRLS)
--    SELECT on v_all_activity_logs only.
-- ---------------------------------------------------------------------------
DO $$ BEGIN
  IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'app_platform_audit') THEN
    CREATE ROLE app_platform_audit LOGIN NOBYPASSRLS;
  END IF;
END $$;
COMMENT ON ROLE app_platform_audit IS 'SELECT on v_all_activity_logs only — platform admin audit trail';

-- ---------------------------------------------------------------------------
-- Schema grants
-- ---------------------------------------------------------------------------
GRANT USAGE ON SCHEMA public TO app_user;
GRANT USAGE ON SCHEMA public TO app_view_owner;
GRANT USAGE ON SCHEMA public TO app_reporting;
GRANT USAGE ON SCHEMA public TO app_platform_audit;
GRANT USAGE ON SCHEMA public TO app_activity_reader;

-- Default privileges for sequences (safe for blanket grant)
ALTER DEFAULT PRIVILEGES FOR ROLE app_schema_owner IN SCHEMA public
  GRANT USAGE, SELECT ON SEQUENCES TO app_user;

-- ---------------------------------------------------------------------------
-- Set passwords (placeholder — replace in production / use secrets manager)
-- ---------------------------------------------------------------------------
-- ALTER ROLE app_user PASSWORD 'change_me';
-- ALTER ROLE app_migrator PASSWORD 'change_me';
-- ALTER ROLE app_reporting PASSWORD 'change_me';
-- ALTER ROLE app_platform_audit PASSWORD 'change_me';
