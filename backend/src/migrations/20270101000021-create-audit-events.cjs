'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE audit_events (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          audit_id UUID NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
          event_type VARCHAR(100) NOT NULL,
          description TEXT,
          metadata JSONB,
          created_by UUID NOT NULL REFERENCES users(id),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_audit_events_tenant_id ON audit_events(tenant_id);`);
      await query(`CREATE INDEX idx_audit_events_audit_id ON audit_events(audit_id);`);
      await query(`CREATE INDEX idx_audit_events_event_type ON audit_events(event_type);`);

      await query(`ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE audit_events FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON audit_events
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS audit_events CASCADE;`);
    });
  },
};
