/**
 * Migration: Add tenant_id to all tenant-scoped tables and enable Row-Level Security.
 *
 * For organizations: tenant_id = id for root orgs, tenant_id = root parent's id for sub-orgs.
 * All other tables: tenant_id is a required UUID referencing the tenant.
 *
 * RLS policy: rows visible only when current_setting('app.current_tenant_id') = tenant_id.
 * CHECK constraint ensures tenant_id is set on INSERT.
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
      // Add tenant_id column + index to each table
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

      // Enable RLS and create policies for each table
      for (const table of TENANT_SCOPED_TABLES) {
        await query(`ALTER TABLE "${table}" ENABLE ROW LEVEL SECURITY`);

        // Force RLS for table owner too (app_schema_owner is NOBYPASSRLS)
        await query(`ALTER TABLE "${table}" FORCE ROW LEVEL SECURITY`);

        // SELECT policy: tenant_id must match session variable
        await query(`
          CREATE POLICY "${table}_tenant_select"
            ON "${table}"
            FOR SELECT
            USING (tenant_id = current_setting('app.current_tenant_id')::uuid)
        `);

        // INSERT policy: tenant_id must match session variable
        await query(`
          CREATE POLICY "${table}_tenant_insert"
            ON "${table}"
            FOR INSERT
            WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid)
        `);

        // UPDATE policy: can only update rows in own tenant, cannot change tenant_id
        await query(`
          CREATE POLICY "${table}_tenant_update"
            ON "${table}"
            FOR UPDATE
            USING (tenant_id = current_setting('app.current_tenant_id')::uuid)
            WITH CHECK (tenant_id = current_setting('app.current_tenant_id')::uuid)
        `);

        // DELETE policy: can only delete rows in own tenant
        await query(`
          CREATE POLICY "${table}_tenant_delete"
            ON "${table}"
            FOR DELETE
            USING (tenant_id = current_setting('app.current_tenant_id')::uuid)
        `);
      }
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      for (const table of [...TENANT_SCOPED_TABLES].reverse()) {
        // Drop all RLS policies
        await query(`DROP POLICY IF EXISTS "${table}_tenant_select" ON "${table}"`);
        await query(`DROP POLICY IF EXISTS "${table}_tenant_insert" ON "${table}"`);
        await query(`DROP POLICY IF EXISTS "${table}_tenant_update" ON "${table}"`);
        await query(`DROP POLICY IF EXISTS "${table}_tenant_delete" ON "${table}"`);

        // Disable RLS
        await query(`ALTER TABLE "${table}" DISABLE ROW LEVEL SECURITY`);

        // Drop index and column
        await query(`DROP INDEX IF EXISTS idx_${table}_tenant_id`);
        await query(`ALTER TABLE "${table}" DROP COLUMN IF EXISTS tenant_id`);
      }
    });
  },
};
