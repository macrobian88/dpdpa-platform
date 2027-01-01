'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TYPE audit_assignee_role AS ENUM ('lead_assessor', 'assessor');
      `);

      await query(`
        CREATE TABLE audit_assignees (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          audit_id UUID NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
          user_id UUID NOT NULL REFERENCES users(id),
          role audit_assignee_role NOT NULL DEFAULT 'assessor',
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE(audit_id, user_id)
        );
      `);

      await query(`CREATE INDEX idx_audit_assignees_tenant_id ON audit_assignees(tenant_id);`);
      await query(`CREATE INDEX idx_audit_assignees_audit_id ON audit_assignees(audit_id);`);
      await query(`CREATE INDEX idx_audit_assignees_user_id ON audit_assignees(user_id);`);

      await query(`ALTER TABLE audit_assignees ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE audit_assignees FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON audit_assignees
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS audit_assignees CASCADE;`);
      await query(`DROP TYPE IF EXISTS audit_assignee_role;`);
    });
  },
};
