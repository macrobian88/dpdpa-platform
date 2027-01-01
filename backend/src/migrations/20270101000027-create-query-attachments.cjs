'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE query_attachments (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          query_message_id UUID NOT NULL REFERENCES query_messages(id) ON DELETE CASCADE,
          file_name VARCHAR(255) NOT NULL,
          file_path VARCHAR(1024) NOT NULL,
          file_size INTEGER NOT NULL,
          mime_type VARCHAR(100) NOT NULL,
          uploaded_by UUID NOT NULL REFERENCES users(id),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_query_attachments_tenant_id ON query_attachments(tenant_id);`);
      await query(`CREATE INDEX idx_query_attachments_message_id ON query_attachments(query_message_id);`);

      await query(`ALTER TABLE query_attachments ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE query_attachments FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON query_attachments
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS query_attachments CASCADE;`);
    });
  },
};
