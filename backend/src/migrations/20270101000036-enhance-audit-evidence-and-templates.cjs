'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      // --- 1. Add columns to audit_evidence ---
      await query(`CREATE TYPE evidence_scan_status AS ENUM ('scanning', 'clean', 'infected', 'scan_failed');`);

      await query(`
        ALTER TABLE audit_evidence
          ADD COLUMN previous_version_id UUID REFERENCES audit_evidence(id),
          ADD COLUMN scan_status evidence_scan_status NOT NULL DEFAULT 'scanning',
          ADD COLUMN quarantine_path VARCHAR(1000),
          ADD COLUMN permanent_path VARCHAR(1000);
      `);

      await query(`CREATE INDEX idx_audit_evidence_scan_status ON audit_evidence(scan_status);`);
      await query(`CREATE INDEX idx_audit_evidence_prev_version ON audit_evidence(previous_version_id) WHERE previous_version_id IS NOT NULL;`);

      // --- 2. Platform evidence templates (NO RLS) ---
      await query(`
        CREATE TABLE platform_evidence_templates (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          control_id UUID REFERENCES framework_controls(id) ON DELETE SET NULL,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          file_path VARCHAR(1000) NOT NULL,
          file_name VARCHAR(500) NOT NULL,
          created_by UUID NOT NULL REFERENCES users(id),
          is_active BOOLEAN NOT NULL DEFAULT true,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_platform_evidence_templates_control ON platform_evidence_templates(control_id);`);
      await query(`CREATE INDEX idx_platform_evidence_templates_active ON platform_evidence_templates(is_active) WHERE is_active = true;`);

      // --- 3. Tenant evidence templates (with RLS) ---
      await query(`
        CREATE TABLE tenant_evidence_templates (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          control_id UUID REFERENCES framework_controls(id) ON DELETE SET NULL,
          name VARCHAR(255) NOT NULL,
          description TEXT,
          file_path VARCHAR(1000) NOT NULL,
          file_name VARCHAR(500) NOT NULL,
          created_by UUID NOT NULL REFERENCES users(id),
          is_active BOOLEAN NOT NULL DEFAULT true,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_tenant_evidence_templates_tenant ON tenant_evidence_templates(tenant_id);`);
      await query(`CREATE INDEX idx_tenant_evidence_templates_control ON tenant_evidence_templates(control_id);`);

      await query(`ALTER TABLE tenant_evidence_templates ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE tenant_evidence_templates FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON tenant_evidence_templates
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS tenant_evidence_templates CASCADE;`);
      await query(`DROP TABLE IF EXISTS platform_evidence_templates CASCADE;`);

      await query(`ALTER TABLE audit_evidence DROP COLUMN IF EXISTS permanent_path;`);
      await query(`ALTER TABLE audit_evidence DROP COLUMN IF EXISTS quarantine_path;`);
      await query(`ALTER TABLE audit_evidence DROP COLUMN IF EXISTS scan_status;`);
      await query(`ALTER TABLE audit_evidence DROP COLUMN IF EXISTS previous_version_id;`);

      await query(`DROP TYPE IF EXISTS evidence_scan_status;`);
    });
  },
};
