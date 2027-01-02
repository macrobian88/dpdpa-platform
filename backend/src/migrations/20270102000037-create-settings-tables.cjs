'use strict';

const { withSchemaOwner } = require('./helpers/withSchemaOwner.cjs');

/** @type {import('sequelize-cli').Migration} */
module.exports = {
  async up(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`
        CREATE TABLE platform_settings (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          setting_key VARCHAR(255) NOT NULL UNIQUE,
          setting_value JSONB NOT NULL DEFAULT '{}',
          description TEXT,
          updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        )
      `);

      await query(`
        CREATE TABLE tenant_settings (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          tenant_id UUID NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
          setting_key VARCHAR(255) NOT NULL,
          setting_value JSONB NOT NULL DEFAULT '{}',
          updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
          CONSTRAINT uq_tenant_settings_key UNIQUE (tenant_id, setting_key)
        )
      `);

      await query(`CREATE INDEX idx_tenant_settings_tenant_id ON tenant_settings(tenant_id)`);

      await query(`
        ALTER TABLE tenant_settings ENABLE ROW LEVEL SECURITY
      `);
      await query(`
        ALTER TABLE tenant_settings FORCE ROW LEVEL SECURITY
      `);
      await query(`
        CREATE POLICY tenant_isolation ON tenant_settings
          USING (tenant_id = safe_current_tenant_id())
          WITH CHECK (tenant_id = safe_current_tenant_id())
      `);

      await query(`
        INSERT INTO platform_settings (setting_key, setting_value, description) VALUES
          ('session_timeout_minutes', '30', 'Session inactivity timeout in minutes'),
          ('otp_expiry_minutes', '5', 'OTP code expiry time in minutes'),
          ('max_evidence_size_mb', '25', 'Maximum evidence file size in MB'),
          ('allowed_evidence_types', '"application/pdf,image/jpeg,image/png,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"', 'Comma-separated allowed MIME types for evidence uploads'),
          ('default_sla_days', '14', 'Default SLA days for new queries'),
          ('evidence_staleness_months', '12', 'Months after which evidence is considered stale'),
          ('max_login_attempts', '5', 'Maximum failed login attempts before temporary lockout'),
          ('lockout_duration_minutes', '15', 'Account lockout duration in minutes after max failed attempts'),
          ('password_policy_enabled', 'false', 'Whether password-based auth is enabled (OTP only by default)'),
          ('export_expiry_hours', '24', 'Hours before data export download link expires'),
          ('export_retention_days', '7', 'Days before exported data is auto-deleted from S3')
        ON CONFLICT (setting_key) DO NOTHING
      `);
    });
  },

  async down(queryInterface) {
    await withSchemaOwner(queryInterface, async (_connection, query) => {
      await query(`DROP POLICY IF EXISTS tenant_isolation ON tenant_settings`);
      await query(`DROP TABLE IF EXISTS tenant_settings`);
      await query(`DROP TABLE IF EXISTS platform_settings`);
    });
  },
};
