'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TYPE question_field_type AS ENUM (
          'text', 'yes_no', 'file_upload', 'date', 'number', 'multi_choice', 'multi_select'
        );
      `);

      await query(`
        CREATE TABLE control_questions (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          control_id UUID NOT NULL REFERENCES framework_controls(id) ON DELETE CASCADE,
          question_text TEXT NOT NULL,
          field_type question_field_type NOT NULL DEFAULT 'text',
          options JSONB,
          is_required BOOLEAN NOT NULL DEFAULT false,
          display_order INTEGER NOT NULL DEFAULT 0,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_control_questions_control_id ON control_questions(control_id);`);
      await query(`CREATE INDEX idx_control_questions_order ON control_questions(control_id, display_order);`);

      await query(`ALTER TABLE control_questions OWNER TO app_schema_owner;`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS control_questions;`);
      await query(`DROP TYPE IF EXISTS question_field_type;`);
    });
  },
};
