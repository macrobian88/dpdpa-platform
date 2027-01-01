'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE platform_query_templates (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name VARCHAR(255) NOT NULL,
          subject VARCHAR(255) NOT NULL,
          description TEXT NOT NULL,
          default_priority VARCHAR(10) NOT NULL CHECK (default_priority IN ('high', 'medium', 'low')),
          default_sla_days INTEGER NOT NULL DEFAULT 7,
          created_by UUID NOT NULL REFERENCES users(id),
          is_active BOOLEAN NOT NULL DEFAULT TRUE,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_platform_query_templates_active ON platform_query_templates(is_active);`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS platform_query_templates CASCADE;`);
    });
  },
};
