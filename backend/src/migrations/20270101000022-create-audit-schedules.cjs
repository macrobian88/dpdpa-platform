'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TYPE audit_schedule_frequency AS ENUM ('quarterly', 'semi_annual', 'annual');
      `);

      await query(`
        CREATE TABLE audit_schedules (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          organization_id UUID NOT NULL REFERENCES organizations(id),
          framework_id UUID NOT NULL REFERENCES frameworks(id),
          frequency audit_schedule_frequency NOT NULL,
          title_template VARCHAR(500) NOT NULL,
          assignee_user_ids JSONB NOT NULL DEFAULT '[]',
          is_active BOOLEAN NOT NULL DEFAULT true,
          next_due_date DATE NOT NULL,
          created_by UUID NOT NULL REFERENCES users(id),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_audit_schedules_tenant_id ON audit_schedules(tenant_id);`);
      await query(`CREATE INDEX idx_audit_schedules_org_id ON audit_schedules(organization_id);`);
      await query(`CREATE INDEX idx_audit_schedules_next_due ON audit_schedules(next_due_date) WHERE is_active = true;`);

      await query(`ALTER TABLE audit_schedules ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE audit_schedules FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON audit_schedules
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS audit_schedules CASCADE;`);
      await query(`DROP TYPE IF EXISTS audit_schedule_frequency;`);
    });
  },
};
