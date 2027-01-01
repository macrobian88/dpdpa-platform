'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TYPE export_status AS ENUM ('pending', 'processing', 'completed', 'failed');
      `);

      await query(`
        CREATE TABLE org_exports (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          org_id UUID NOT NULL REFERENCES organizations(id),
          status export_status NOT NULL DEFAULT 'pending',
          s3_key TEXT,
          file_size BIGINT,
          initiated_by UUID NOT NULL REFERENCES users(id),
          error_message TEXT,
          expires_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_org_exports_tenant_id ON org_exports(tenant_id);`);
      await query(`CREATE INDEX idx_org_exports_org_id ON org_exports(org_id);`);
      await query(`CREATE INDEX idx_org_exports_status ON org_exports(status);`);
      await query(`
        CREATE UNIQUE INDEX idx_org_exports_active_per_org
        ON org_exports(org_id) WHERE status IN ('pending', 'processing');
      `);
      await query(`
        CREATE INDEX idx_org_exports_expires_at ON org_exports(expires_at)
        WHERE expires_at IS NOT NULL AND status = 'completed';
      `);

      await query(`ALTER TABLE org_exports ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE org_exports FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON org_exports
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);

      await query(`ALTER TABLE org_exports OWNER TO app_schema_owner;`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS org_exports;`);
      await query(`DROP TYPE IF EXISTS export_status;`);
    });
  },
};
