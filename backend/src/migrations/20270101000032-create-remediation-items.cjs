'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TYPE remediation_status AS ENUM ('open', 'in_progress', 'resolved', 'deferred');
      `);

      await query(`
        CREATE TABLE remediation_items (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          audit_id UUID NOT NULL REFERENCES audits(id),
          control_id UUID NOT NULL REFERENCES framework_controls(id),
          audit_response_id UUID NOT NULL REFERENCES audit_responses(id),
          action_description TEXT NOT NULL,
          assigned_to UUID REFERENCES users(id),
          target_date DATE,
          status remediation_status NOT NULL DEFAULT 'open',
          resolution_notes TEXT,
          resolved_at TIMESTAMPTZ,
          created_by UUID NOT NULL REFERENCES users(id),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_remediation_items_tenant_id ON remediation_items(tenant_id);`);
      await query(`CREATE INDEX idx_remediation_items_audit_id ON remediation_items(audit_id);`);
      await query(`CREATE INDEX idx_remediation_items_status ON remediation_items(status);`);
      await query(`CREATE INDEX idx_remediation_items_assigned_to ON remediation_items(assigned_to);`);

      await query(`ALTER TABLE remediation_items ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE remediation_items FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON remediation_items
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS remediation_items CASCADE;`);
      await query(`DROP TYPE IF EXISTS remediation_status;`);
    });
  },
};
