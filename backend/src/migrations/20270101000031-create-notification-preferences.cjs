'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE notification_preferences (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          notification_type VARCHAR(50) NOT NULL,
          email_enabled BOOLEAN NOT NULL DEFAULT TRUE,
          email_frequency VARCHAR(20) NOT NULL DEFAULT 'immediate'
            CHECK (email_frequency IN ('immediate', 'daily_digest', 'weekly_digest')),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE (user_id, notification_type)
        );
      `);

      await query(`CREATE INDEX idx_notification_preferences_user ON notification_preferences(user_id);`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS notification_preferences CASCADE;`);
    });
  },
};
