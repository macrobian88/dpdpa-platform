'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE activity_logs (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          user_id UUID NOT NULL REFERENCES users(id),
          action VARCHAR(100) NOT NULL,
          entity_type VARCHAR(50) NOT NULL,
          entity_id UUID NOT NULL,
          org_id UUID REFERENCES organizations(id),
          source_event_id UUID,
          details JSONB NOT NULL DEFAULT '{}',
          ip_address VARCHAR(45),
          user_agent VARCHAR(512),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_activity_logs_created_at ON activity_logs(created_at);`);
      await query(`CREATE INDEX idx_activity_logs_org_created ON activity_logs(org_id, created_at);`);
      await query(`CREATE INDEX idx_activity_logs_entity ON activity_logs(entity_type, entity_id);`);
      await query(`CREATE INDEX idx_activity_logs_user ON activity_logs(user_id);`);
      await query(`CREATE UNIQUE INDEX idx_activity_logs_source_event ON activity_logs(source_event_id) WHERE source_event_id IS NOT NULL;`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS activity_logs CASCADE;`);
    });
  },
};
