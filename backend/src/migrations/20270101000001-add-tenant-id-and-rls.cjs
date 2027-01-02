/**
 * Migration: Create fail-closed tenant context functions for Row-Level Security.
 *
 *   safe_current_tenant_id() — returns nil UUID if not set (matches nothing)
 *   safe_current_org_id() — returns nil UUID if not set (matches nothing)
 *
 * Individual table-creation migrations handle their own tenant_id columns,
 * RLS enable, and tenant_isolation policies.
 */
'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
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
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`DROP FUNCTION IF EXISTS safe_current_org_id()`);
      await query(`DROP FUNCTION IF EXISTS safe_current_tenant_id()`);
    });
  },
};
