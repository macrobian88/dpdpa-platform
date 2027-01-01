'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`
        CREATE TABLE org_audit_log (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          org_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          action VARCHAR(100) NOT NULL,
          changed_by UUID REFERENCES users(id) ON DELETE SET NULL,
          old_values JSONB,
          new_values JSONB,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await query(`CREATE INDEX idx_org_audit_log_tenant_id ON org_audit_log (tenant_id)`);
      await query(`CREATE INDEX idx_org_audit_log_org_id ON org_audit_log (org_id)`);
      await query(`CREATE INDEX idx_org_audit_log_action ON org_audit_log (action)`);
      await query(`CREATE INDEX idx_org_audit_log_created_at ON org_audit_log (created_at)`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`DROP TABLE IF EXISTS org_audit_log CASCADE`);
    });
  },
};
