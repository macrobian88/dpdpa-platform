'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TYPE audit_response_status AS ENUM (
          'not_started', 'in_progress', 'compliant', 'partially_compliant', 'non_compliant', 'not_applicable'
        );
      `);

      await query(`
        CREATE TYPE audit_review_status AS ENUM ('pending', 'accepted', 'rejected');
      `);

      await query(`
        CREATE TABLE audit_responses (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          audit_id UUID NOT NULL REFERENCES audits(id) ON DELETE CASCADE,
          control_id UUID NOT NULL REFERENCES framework_controls(id),
          status audit_response_status NOT NULL DEFAULT 'not_started',
          notes TEXT,
          responded_by UUID REFERENCES users(id),
          reviewed_by UUID REFERENCES users(id),
          review_status audit_review_status,
          review_notes TEXT,
          is_locked BOOLEAN NOT NULL DEFAULT false,
          locked_at TIMESTAMPTZ,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE(audit_id, control_id)
        );
      `);

      await query(`CREATE INDEX idx_audit_responses_tenant_id ON audit_responses(tenant_id);`);
      await query(`CREATE INDEX idx_audit_responses_audit_id ON audit_responses(audit_id);`);
      await query(`CREATE INDEX idx_audit_responses_control_id ON audit_responses(control_id);`);
      await query(`CREATE INDEX idx_audit_responses_status ON audit_responses(status);`);

      await query(`ALTER TABLE audit_responses ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE audit_responses FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON audit_responses
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS audit_responses CASCADE;`);
      await query(`DROP TYPE IF EXISTS audit_review_status;`);
      await query(`DROP TYPE IF EXISTS audit_response_status;`);
    });
  },
};
