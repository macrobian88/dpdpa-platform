'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (qi) => {
      await qi.sequelize.query(`
        CREATE TABLE user_sessions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          refresh_token_id UUID REFERENCES refresh_tokens(id) ON DELETE SET NULL,
          device_info JSONB DEFAULT '{}',
          ip_address VARCHAR(45),
          last_active_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await qi.sequelize.query(`
        CREATE INDEX idx_user_sessions_user_id ON user_sessions(user_id)
      `);
      await qi.sequelize.query(`
        CREATE INDEX idx_user_sessions_active ON user_sessions(user_id, is_active) WHERE is_active = TRUE
      `);
      await qi.sequelize.query(`
        CREATE INDEX idx_user_sessions_last_active ON user_sessions(last_active_at)
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (qi) => {
      await qi.sequelize.query('DROP TABLE IF EXISTS user_sessions CASCADE');
    });
  },
};
