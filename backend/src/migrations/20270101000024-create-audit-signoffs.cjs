'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE audit_signoffs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          audit_id UUID NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
          user_id UUID NOT NULL REFERENCES users(id),
          role VARCHAR(20) NOT NULL CHECK (role IN ('assessor', 'org_admin')),
          signed_at TIMESTAMPTZ,
          ip_address VARCHAR(45),
          otp_verified BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE(audit_id, role)
        );
      `);

      await query(`CREATE INDEX idx_audit_signoffs_tenant_id ON audit_signoffs(tenant_id);`);
      await query(`CREATE INDEX idx_audit_signoffs_audit_id ON audit_signoffs(audit_id);`);
      await query(`CREATE INDEX idx_audit_signoffs_user_id ON audit_signoffs(user_id);`);

      await query(`ALTER TABLE audit_signoffs ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE audit_signoffs FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON audit_signoffs
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS audit_signoffs CASCADE;`);
    });
  },
};
