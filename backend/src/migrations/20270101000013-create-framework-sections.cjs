'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE framework_sections (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          framework_id UUID NOT NULL REFERENCES frameworks(id) ON DELETE CASCADE,
          title VARCHAR(255) NOT NULL,
          description TEXT,
          display_order INTEGER NOT NULL DEFAULT 0,
          is_sdf_only BOOLEAN NOT NULL DEFAULT false,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_framework_sections_framework_id ON framework_sections(framework_id);`);
      await query(`CREATE INDEX idx_framework_sections_order ON framework_sections(framework_id, display_order);`);

      await query(`ALTER TABLE framework_sections OWNER TO app_schema_owner;`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS framework_sections;`);
    });
  },
};
