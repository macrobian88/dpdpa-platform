'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TYPE outbox_event_status AS ENUM ('pending', 'processing', 'processed', 'dead_letter');
      `);

      await query(`
        CREATE TABLE outbox_events (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          event_type VARCHAR(100) NOT NULL,
          payload JSONB NOT NULL DEFAULT '{}',
          status outbox_event_status NOT NULL DEFAULT 'pending',
          attempts INTEGER NOT NULL DEFAULT 0,
          max_attempts INTEGER NOT NULL DEFAULT 5,
          last_error TEXT,
          claimed_at TIMESTAMPTZ,
          next_attempt_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          processed_at TIMESTAMPTZ
        );
      `);

      await query(`CREATE INDEX idx_outbox_events_status_next ON outbox_events(status, next_attempt_at) WHERE status = 'pending';`);
      await query(`CREATE INDEX idx_outbox_events_created_at ON outbox_events(created_at);`);
      await query(`CREATE INDEX idx_outbox_events_claimed_stale ON outbox_events(status, claimed_at) WHERE status = 'processing';`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS outbox_events CASCADE;`);
      await query(`DROP TYPE IF EXISTS outbox_event_status;`);
    });
  },
};
