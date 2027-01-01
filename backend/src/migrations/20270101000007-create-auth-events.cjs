'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (qi) => {
      await qi.sequelize.query(`
        CREATE TYPE auth_event_type AS ENUM (
          'otp_requested',
          'otp_verified',
          'login_success',
          'login_failed',
          'otp_brute_force',
          'account_locked',
          'logout',
          'session_expired',
          'force_logout_all'
        )
      `);

      await qi.sequelize.query(`
        CREATE TABLE auth_events (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID REFERENCES users(id) ON DELETE SET NULL,
          email_or_phone VARCHAR(255),
          event_type auth_event_type NOT NULL,
          ip_address VARCHAR(45),
          user_agent VARCHAR(512),
          metadata JSONB DEFAULT '{}',
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await qi.sequelize.query(`
        CREATE INDEX idx_auth_events_user_id ON auth_events(user_id)
      `);
      await qi.sequelize.query(`
        CREATE INDEX idx_auth_events_type ON auth_events(event_type)
      `);
      await qi.sequelize.query(`
        CREATE INDEX idx_auth_events_created_at ON auth_events(created_at)
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (qi) => {
      await qi.sequelize.query('DROP TABLE IF EXISTS auth_events CASCADE');
      await qi.sequelize.query('DROP TYPE IF EXISTS auth_event_type');
    });
  },
};
