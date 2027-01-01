'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE tenant_query_templates (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          name VARCHAR(255) NOT NULL,
          subject VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          default_priority VARCHAR(10) NOT NULL CHECK (default_priority IN ('high', 'medium', 'low')),
          default_sla_days INTEGER NOT NULL DEFAULT 7,
          created_by UUID NOT NULL REFERENCES users(id),
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_tenant_query_templates_tenant_id ON tenant_query_templates(tenant_id);`);
      await query(`CREATE INDEX idx_tenant_query_templates_active ON tenant_query_templates(tenant_id, is_active);`);

      await query(`ALTER TABLE tenant_query_templates ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE tenant_query_templates FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON tenant_query_templates
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS tenant_query_templates CASCADE;`);
    });
  },
};
