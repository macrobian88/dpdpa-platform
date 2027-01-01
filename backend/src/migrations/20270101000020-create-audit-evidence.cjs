'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE audit_evidence (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          audit_response_id UUID NOT NULL REFERENCES audit_responses(id) ON DELETE CASCADE,
          file_name VARCHAR(500) NOT NULL,
          file_path VARCHAR(1000) NOT NULL,
          file_size BIGINT NOT NULL,
          mime_type VARCHAR(255) NOT NULL,
          version INTEGER NOT NULL DEFAULT 1,
          uploaded_by UUID NOT NULL REFERENCES users(id),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_audit_evidence_tenant_id ON audit_evidence(tenant_id);`);
      await query(`CREATE INDEX idx_audit_evidence_response_id ON audit_evidence(audit_response_id);`);

      await query(`ALTER TABLE audit_evidence ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE audit_evidence FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON audit_evidence
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS audit_evidence CASCADE;`);
    });
  },
};
