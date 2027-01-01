'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TYPE audit_status AS ENUM (
          'draft', 'in_progress', 'paused', 'under_review', 'completed', 'closed'
        );
      `);

      await query(`
        CREATE TABLE audits (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          organization_id UUID NOT NULL REFERENCES organizations(id),
          framework_id UUID NOT NULL REFERENCES frameworks(id),
          title VARCHAR(500) NOT NULL,
          description TEXT,
          audit_period_start DATE,
          audit_period_end DATE,
          includes_sdf BOOLEAN NOT NULL DEFAULT false,
          status audit_status NOT NULL DEFAULT 'draft',
          previous_status VARCHAR(50),
          created_by UUID NOT NULL REFERENCES users(id),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_audits_tenant_id ON audits(tenant_id);`);
      await query(`CREATE INDEX idx_audits_organization_id ON audits(organization_id);`);
      await query(`CREATE INDEX idx_audits_framework_id ON audits(framework_id);`);
      await query(`CREATE INDEX idx_audits_status ON audits(status);`);
      await query(`CREATE INDEX idx_audits_created_by ON audits(created_by);`);

      await query(`ALTER TABLE audits ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE audits FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON audits
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS audits CASCADE;`);
      await query(`DROP TYPE IF EXISTS audit_status;`);
    });
  },
};
