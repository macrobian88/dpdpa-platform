'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`
        CREATE TYPE org_size AS ENUM ('micro', 'small', 'medium', 'large', 'enterprise')
      `);

      await query(`
        CREATE TYPE org_status AS ENUM ('active', 'suspended', 'inactive')
      `);

      await query(`
        CREATE TABLE organizations (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          name VARCHAR(255) NOT NULL,
          parent_org_id UUID REFERENCES organizations(id) ON DELETE SET NULL,
          industry VARCHAR(255),
          size org_size,
          cin VARCHAR(21),
          gstin VARCHAR(15),
          is_sdf BOOLEAN NOT NULL DEFAULT FALSE,
          sdf_effective_date DATE,
          primary_contact_name VARCHAR(255),
          primary_contact_email VARCHAR(255),
          primary_contact_phone VARCHAR(20),
          address_line1 VARCHAR(255),
          address_line2 VARCHAR(255),
          city VARCHAR(100),
          state VARCHAR(100),
          pincode VARCHAR(10),
          status org_status NOT NULL DEFAULT 'active',
          suspended_at TIMESTAMPTZ,
          suspended_reason TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await query(`CREATE INDEX idx_organizations_tenant_id ON organizations (tenant_id)`);
      await query(`CREATE INDEX idx_organizations_parent_org_id ON organizations (parent_org_id)`);
      await query(`CREATE INDEX idx_organizations_status ON organizations (status)`);
      await query(`CREATE INDEX idx_organizations_is_sdf ON organizations (is_sdf)`);
      await query(`CREATE INDEX idx_organizations_name ON organizations (name)`);

      await query(`ALTER TABLE organizations ENABLE ROW LEVEL SECURITY`);
      await query(`ALTER TABLE organizations FORCE ROW LEVEL SECURITY`);
      await query(`
        CREATE POLICY tenant_isolation ON organizations
          USING (tenant_id = safe_current_tenant_id())
          WITH CHECK (tenant_id = safe_current_tenant_id())
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`DROP TABLE IF EXISTS organizations CASCADE`);
      await query(`DROP TYPE IF EXISTS org_status`);
      await query(`DROP TYPE IF EXISTS org_size`);
    });
  },
};
