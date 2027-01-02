'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`
        CREATE TYPE org_role AS ENUM (
          'assessment_executive',
          'org_admin',
          'org_executive_rw',
          'org_executive_ro'
        )
      `);

      await query(`
        CREATE TABLE user_memberships (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          organization_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          role org_role NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT user_memberships_user_org_unique UNIQUE (user_id, organization_id)
        )
      `);

      await query(`CREATE INDEX idx_user_memberships_user_id ON user_memberships (user_id)`);
      await query(`CREATE INDEX idx_user_memberships_org_id ON user_memberships (organization_id)`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`DROP TABLE IF EXISTS user_memberships CASCADE`);
      await query(`DROP TYPE IF EXISTS org_role`);
    });
  },
};
