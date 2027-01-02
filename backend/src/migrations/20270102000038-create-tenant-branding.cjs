'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`
        CREATE TABLE tenant_branding (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL UNIQUE REFERENCES organizations(id) ON DELETE CASCADE,
          logo_url VARCHAR(1000),
          favicon_url VARCHAR(1000),
          primary_color VARCHAR(7) NOT NULL DEFAULT '#1E40AF',
          secondary_color VARCHAR(7) NOT NULL DEFAULT '#1E3A5F',
          display_name VARCHAR(255),
          email_header_text TEXT,
          email_footer_text TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await query(`CREATE INDEX idx_tenant_branding_tenant_id ON tenant_branding(tenant_id)`);

      await query(`ALTER TABLE tenant_branding ENABLE ROW LEVEL SECURITY`);
      await query(`ALTER TABLE tenant_branding FORCE ROW LEVEL SECURITY`);
      await query(`
        CREATE POLICY tenant_isolation ON tenant_branding
          USING (tenant_id = safe_current_tenant_id())
          WITH CHECK (tenant_id = safe_current_tenant_id())
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`DROP POLICY IF EXISTS tenant_isolation ON tenant_branding`);
      await query(`DROP TABLE IF EXISTS tenant_branding`);
    });
  },
};
