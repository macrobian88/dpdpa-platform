'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`
        CREATE TYPE user_status AS ENUM ('active', 'inactive', 'invited')
      `);

      await query(`
        CREATE TABLE users (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          email VARCHAR(255) NOT NULL,
          phone VARCHAR(20),
          name VARCHAR(255),
          is_platform_admin BOOLEAN NOT NULL DEFAULT FALSE,
          status user_status NOT NULL DEFAULT 'invited',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT users_email_unique UNIQUE (email)
        )
      `);

      await query(`CREATE INDEX idx_users_email ON users (email)`);
      await query(`CREATE INDEX idx_users_status ON users (status)`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`DROP TABLE IF EXISTS users CASCADE`);
      await query(`DROP TYPE IF EXISTS user_status`);
    });
  },
};
