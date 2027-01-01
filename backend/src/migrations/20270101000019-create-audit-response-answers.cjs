'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TABLE audit_response_answers (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL,
          audit_response_id UUID NOT NULL REFERENCES audit_responses(id) ON DELETE CASCADE,
          question_id UUID NOT NULL REFERENCES control_questions(id),
          answer_text TEXT,
          answer_json JSONB,
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          UNIQUE(audit_response_id, question_id)
        );
      `);

      await query(`CREATE INDEX idx_audit_response_answers_tenant_id ON audit_response_answers(tenant_id);`);
      await query(`CREATE INDEX idx_audit_response_answers_response_id ON audit_response_answers(audit_response_id);`);

      await query(`ALTER TABLE audit_response_answers ENABLE ROW LEVEL SECURITY;`);
      await query(`ALTER TABLE audit_response_answers FORCE ROW LEVEL SECURITY;`);
      await query(`
        CREATE POLICY tenant_isolation ON audit_response_answers
        USING (tenant_id = safe_current_tenant_id())
        WITH CHECK (tenant_id = safe_current_tenant_id());
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS audit_response_answers CASCADE;`);
    });
  },
};
