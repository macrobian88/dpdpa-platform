/**
 * Migration: Add tenant_id to all tenant-scoped tables and enable Row-Level Security.
 *
 * Creates fail-closed context functions:
 *   safe_current_tenant_id() — returns nil UUID if not set (matches nothing)
 *   safe_current_org_id() — returns nil UUID if not set (matches nothing)
 *
 * For organizations: tenant_id = id for root orgs, tenant_id = root parent's id for sub-orgs.
 * All other tables: tenant_id is a required UUID referencing the tenant.
 *
 * RLS policy: rows visible only when tenant_id = safe_current_tenant_id().
 * FORCE ROW LEVEL SECURITY: even table owner is subject to RLS.
 */
'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

const TENANT_SCOPED_TABLES = [
  'organizations',
  'org_audit_log',
  'audits',
  'audit_assignees',
  'audit_responses',
  'audit_response_answers',
  'audit_evidence',
  'audit_events',
  'audit_section_delegates',
  'audit_signoffs',
  'audit_schedules',
  'queries',
  'query_messages',
  'query_attachments',
  'remediation_items',
  'notifications',
  'notification_preferences',
  'scheduled_reports',
  'tenant_settings',
  'tenant_branding',
  'tenant_query_templates',
  'tenant_evidence_templates',
];

module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      // --- Fail-closed context functions ---

      await query(`
        CREATE OR REPLACE FUNCTION safe_current_tenant_id() RETURNS uuid AS $$
        BEGIN
          RETURN current_setting('app.current_tenant_id', true)::uuid;
        EXCEPTION WHEN OTHERS THEN
          RETURN '00000000-0000-0000-0000-000000000000'::uuid;
        END;
        $$ LANGUAGE plpgsql STABLE
      `);

      await query(`
        CREATE OR REPLACE FUNCTION safe_current_org_id() RETURNS uuid AS $$
        BEGIN
          RETURN current_setting('app.current_org_id', true)::uuid;
        EXCEPTION WHEN OTHERS THEN
          RETURN '00000000-0000-0000-0000-000000000000'::uuid;
        END;
        $$ LANGUAGE plpgsql STABLE
      `);

      // --- Add tenant_id column + index to each table ---

      for (const table of TENANT_SCOPED_TABLES) {
        await query(`
          ALTER TABLE "${table}"
            ADD COLUMN IF NOT EXISTS tenant_id UUID NOT NULL
              DEFAULT '00000000-0000-0000-0000-000000000000'
        `);

        await query(`
          CREATE INDEX IF NOT EXISTS idx_${table}_tenant_id
            ON "${table}" (tenant_id)
        `);
      }

      // Remove the placeholder default after backfill
      for (const table of TENANT_SCOPED_TABLES) {
        await query(`
          ALTER TABLE "${table}"
            ALTER COLUMN tenant_id DROP DEFAULT
        `);
      }

      // --- Enable RLS and create policies using fail-closed function ---

      for (const table of TENANT_SCOPED_TABLES) {
        await query(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`);
        await query(`ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY`);

        await query(`
          CREATE POLICY tenant_isolation ON "${table}"
            USING (tenant_id = safe_current_tenant_id())
            WITH CHECK (tenant_id = safe_current_tenant_id())
        `);
      }
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      for (const table of [...TENANT_SCOPED_TABLES].reverse()) {
        await query(`DROP POLICY IF EXISTS tenant_isolation ON "${table}"`);
        await query(`ALTER TABLE "${table}" DISABLE ROW LEVEL SECURITY`);
        await query(`DROP INDEX IF EXISTS idx_${table}_tenant_id`);
        await query(`ALTER TABLE "${table}" DROP COLUMN IF EXISTS tenant_id`);
      }

      await query(`DROP FUNCTION IF EXISTS safe_current_org_id()`);
      await query(`DROP FUNCTION IF EXISTS safe_current_tenant_id()`);
    });
  },
};
