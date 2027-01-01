'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE audit_section_delegates (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          audit_id UUID NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
          section_id UUID NOT NULL REFERENCES framework_sections(id),
          user_id UUID NOT NULL REFERENCES users(id),
          created_by UUID NOT NULL REFERENCES users(id),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE(audit_id, section_id, user_id)
        );
      `);

      await query(`CREATE INDEX idx_audit_section_delegates_tenant_id ON audit_section_delegates(tenant_id);`);
      await query(`CREATE INDEX idx_audit_section_delegates_audit_id ON audit_section_delegates(audit_id);`);
      await query(`CREATE INDEX idx_audit_section_delegates_user_id ON audit_section_delegates(user_id);`);

      await query(`ALTER TABLE audit_section_delegates ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE audit_section_delegates FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON audit_section_delegates
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS audit_section_delegates CASCADE;`);
    });
  },
};
