'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`
        CREATE TYPE otp_type AS ENUM ('email', 'sms')
      `);

      await query(`
        CREATE TABLE otp_tokens (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
          otp_hash VARCHAR(255) NOT NULL,
          type otp_type NOT NULL DEFAULT 'email',
          expires_at TIMESTAMPTZ NOT NULL,
          attempts INTEGER NOT NULL DEFAULT 0,
          used BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await query(`CREATE INDEX idx_otp_tokens_user_id ON otp_tokens (user_id)`);
      await query(`CREATE INDEX idx_otp_tokens_expires_at ON otp_tokens (expires_at)`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`DROP TABLE IF EXISTS otp_tokens CASCADE`);
      await query(`DROP TYPE IF EXISTS otp_type`);
    });
  },
};
