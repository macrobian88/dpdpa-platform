import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const Audit = sequelize.define('Audit', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  organizationId: { type: DataTypes.UUID, allowNull: false, field: 'organization_id' },
  frameworkId: { type: DataTypes.UUID, allowNull: false, field: 'framework_id' },
  title: { type: DataTypes.STRING(500), allowNull: false },
  description: { type: DataTypes.TEXT },
  auditPeriodStart: { type: DataTypes.DATEONLY, field: 'audit_period_start' },
  auditPeriodEnd: { type: DataTypes.DATEONLY, field: 'audit_period_end' },
  includesSdf: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'includes_sdf' },
  status: { type: DataTypes.ENUM('draft', 'in_progress', 'paused', 'under_review', 'completed', 'closed'), allowNull: false, defaultValue: 'draft' },
  previousStatus: { type: DataTypes.STRING(50), field: 'previous_status' },
  createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
}, {
  tableName: 'audits',
  underscored: true,
  timestamps: true,
});

Audit.associate = (models) => {
  Audit.belongsTo(models.Organization, { foreignKey: 'organizationId', as: 'organization' });
  Audit.belongsTo(models.Framework, { foreignKey: 'frameworkId', as: 'framework' });
  Audit.belongsTo(models.User, { foreignKey: 'createdBy', as: 'creator' });
  Audit.hasMany(models.AuditAssignee, { foreignKey: 'auditId', as: 'assignees' });
  Audit.hasMany(models.AuditResponse, { foreignKey: 'auditId', as: 'responses' });
  Audit.hasMany(models.AuditEvent, { foreignKey: 'auditId', as: 'events' });
  Audit.hasMany(models.AuditSignoff, { foreignKey: 'auditId', as: 'signoffs' });
  Audit.hasMany(models.Query, { foreignKey: 'auditId', as: 'queries' });
};

export default Audit;
