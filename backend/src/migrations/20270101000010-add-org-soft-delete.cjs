'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`ALTER TYPE org_status ADD VALUE IF NOT EXISTS 'deleted'`);

      await query(`
        ALTER TABLE organizations
        ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ
      `);

      await query(`
        CREATE INDEX IF NOT EXISTS idx_organizations_deleted_at
        ON organizations (deleted_at)
        WHERE deleted_at IS NOT NULL
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP INDEX IF EXISTS idx_organizations_deleted_at`);
      await query(`ALTER TABLE organizations DROP COLUMN IF EXISTS deleted_at`);
    });
  },
};
