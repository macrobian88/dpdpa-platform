'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE queries (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          query_ref VARCHAR(20) NOT NULL UNIQUE,
          audit_id UUID NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
          control_id UUID REFERENCES framework_controls(id) ON DELETE SET NULL,
          raised_by UUID NOT NULL REFERENCES users(id),
          subject VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          priority VARCHAR(10) NOT NULL CHECK (priority IN ('high', 'medium', 'low')),
          sla_deadline TIMESTAMPTZ,
          sla_remaining_seconds INTEGER,
          status VARCHAR(20) NOT NULL DEFAULT 'open'
            CHECK (status IN ('open', 'responded', 'under_review', 'closed', 'escalated')),
          escalation_level INTEGER NOT NULL DEFAULT 0,
          closed_by UUID REFERENCES users(id),
          closed_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_queries_tenant_id ON queries(tenant_id);`);
      await query(`CREATE INDEX idx_queries_audit_id ON queries(audit_id);`);
      await query(`CREATE INDEX idx_queries_status ON queries(status);`);
      await query(`CREATE INDEX idx_queries_raised_by ON queries(raised_by);`);
      await query(`CREATE INDEX idx_queries_sla_deadline ON queries(sla_deadline) WHERE status = 'open' AND sla_remaining_seconds IS NULL;`);

      await query(`ALTER TABLE queries ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE queries FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON queries
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS queries CASCADE;`);
    });
  },
};
