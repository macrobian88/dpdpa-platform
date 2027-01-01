'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TYPE control_response_type AS ENUM ('simple_status', 'detailed_questionnaire');
      `);

      await query(`
        CREATE TABLE framework_controls (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          section_id UUID NOT NULL REFERENCES framework_sections(id) ON DELETE CASCADE,
          control_ref VARCHAR(50) NOT NULL,
          title VARCHAR(500) NOT NULL,
          description TEXT,
          guidance TEXT,
          legal_reference VARCHAR(255),
          is_sdf_only BOOLEAN NOT NULL DEFAULT false,
          response_type control_response_type NOT NULL DEFAULT 'simple_status',
          risk_weight INTEGER NOT NULL DEFAULT 5 CHECK (risk_weight >= 1 AND risk_weight <= 10),
          display_order INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_framework_controls_section_id ON framework_controls(section_id);`);
      await query(`CREATE INDEX idx_framework_controls_order ON framework_controls(section_id, display_order);`);
      await query(`CREATE INDEX idx_framework_controls_ref ON framework_controls(control_ref);`);

      await query(`ALTER TABLE framework_controls OWNER TO app_schema_owner;`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS framework_controls;`);
      await query(`DROP TYPE IF EXISTS control_response_type;`);
    });
  },
};
