'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE query_messages (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          query_id UUID NOT NULL REFERENCES queries(id) ON DELETE CASCADE,
          sender_id UUID NOT NULL REFERENCES users(id),
          message TEXT NOT NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_query_messages_tenant_id ON query_messages(tenant_id);`);
      await query(`CREATE INDEX idx_query_messages_query_id ON query_messages(query_id);`);

      await query(`ALTER TABLE query_messages ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE query_messages FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON query_messages
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS query_messages CASCADE;`);
    });
  },
};
