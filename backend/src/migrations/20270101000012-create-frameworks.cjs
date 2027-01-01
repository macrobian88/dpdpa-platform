'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TYPE framework_status AS ENUM ('draft', 'published', 'archived');
      `);

      await query(`
        CREATE TABLE frameworks (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name VARCHAR(255) NOT NULL,
          description TEXT,
          type VARCHAR(100),
          version VARCHAR(50) NOT NULL DEFAULT '1.0',
          status framework_status NOT NULL DEFAULT 'draft',
          is_default BOOLEAN NOT NULL DEFAULT false,
          created_by UUID REFERENCES users(id),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_frameworks_status ON frameworks(status);`);
      await query(`CREATE INDEX idx_frameworks_type ON frameworks(type);`);
      await query(`
        CREATE UNIQUE INDEX idx_frameworks_default
        ON frameworks(is_default) WHERE is_default = true;
      `);

      await query(`ALTER TABLE frameworks OWNER TO app_schema_owner;`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS frameworks;`);
      await query(`DROP TYPE IF EXISTS framework_status;`);
    });
  },
};
