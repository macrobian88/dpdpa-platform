'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`
        CREATE TYPE scheduled_report_type AS ENUM ('dashboard_summary', 'audit_status', 'overdue_queries');
      `);

      await query(`
        CREATE TYPE report_frequency AS ENUM ('weekly', 'monthly');
      `);

      await query(`
        CREATE TABLE scheduled_reports (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name VARCHAR(255) NOT NULL,
          report_type scheduled_report_type NOT NULL,
          frequency report_frequency NOT NULL,
          day_of_week SMALLINT CHECK (day_of_week >= 0 AND day_of_week <= 6),
          day_of_month SMALLINT CHECK (day_of_month >= 1 AND day_of_month <= 28),
          recipients JSONB NOT NULL DEFAULT '[]',
          filters JSONB NOT NULL DEFAULT '{}',
          is_active BOOLEAN NOT NULL DEFAULT true,
          last_run_at TIMESTAMPTZ,
          created_by UUID NOT NULL REFERENCES users(id),
          created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
        );
      `);

      await query(`CREATE INDEX idx_scheduled_reports_is_active ON scheduled_reports(is_active);`);
      await query(`CREATE INDEX idx_scheduled_reports_created_by ON scheduled_reports(created_by);`);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (connection, query) => {
      await query(`DROP TABLE IF EXISTS scheduled_reports CASCADE;`);
      await query(`DROP TYPE IF EXISTS report_frequency;`);
      await query(`DROP TYPE IF EXISTS scheduled_report_type;`);
    });
  },
};
