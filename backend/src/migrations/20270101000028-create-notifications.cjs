'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE notifications (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          user_id UUID NOT NULL REFERENCES users(id),
          type VARCHAR(50) NOT NULL,
          title VARCHAR(255) NOT NULL,
          message TEXT NOT NULL,
          reference_type VARCHAR(50),
          reference_id UUID,
          source_event_id UUID,
          is_read BOOLEAN NOT NULL DEFAULT FALSE,
          email_sent BOOLEAN NOT NULL DEFAULT FALSE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_notifications_tenant_id ON notifications(tenant_id);`);
      await query(`CREATE INDEX idx_notifications_user_id ON notifications(user_id);`);
      await query(`CREATE INDEX idx_notifications_is_read ON notifications(user_id, is_read) WHERE is_read = FALSE;`);
      await query(`
        CREATE UNIQUE INDEX idx_notifications_source_dedup
        ON notifications(user_id, source_event_id)
        WHERE source_event_id IS NOT NULL;
      `);

      await query(`ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE notifications FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON notifications
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS notifications CASCADE;`);
    });
  },
};
