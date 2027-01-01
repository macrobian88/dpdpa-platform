import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * @typedef {Object} ScheduledReportAttributes
 * @property {string} id
 * @property {string} name
 * @property {'dashboard_summary'|'audit_status'|'overdue_queries'} reportType
 * @property {'weekly'|'monthly'} frequency
 * @property {number|null} dayOfWeek
 * @property {number|null} dayOfMonth
 * @property {string[]} recipients
 * @property {object} filters
 * @property {boolean} isActive
 * @property {Date|null} lastRunAt
 * @property {string} createdBy
 */
const ScheduledReport = sequelize.define('ScheduledReport', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  name: { type: DataTypes.STRING(255), allowNull: false },
  reportType: { type: DataTypes.ENUM('dashboard_summary', 'audit_status', 'overdue_queries'), allowNull: false, field: 'report_type' },
  frequency: { type: DataTypes.ENUM('weekly', 'monthly'), allowNull: false },
  dayOfWeek: { type: DataTypes.SMALLINT, field: 'day_of_week' },
  dayOfMonth: { type: DataTypes.SMALLINT, field: 'day_of_month' },
  recipients: { type: DataTypes.JSONB, allowNull: false, defaultValue: [] },
  filters: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
  lastRunAt: { type: DataTypes.DATE, field: 'last_run_at' },
  createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
}, {
  tableName: 'scheduled_reports',
  underscored: true,
  timestamps: true,
});

ScheduledReport.associate = (models) => {
  ScheduledReport.belongsTo(models.User, { foreignKey: 'createdBy', as: 'creator' });
};

export default ScheduledReport;
