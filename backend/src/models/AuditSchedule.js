import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const AuditSchedule = sequelize.define('AuditSchedule', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  organizationId: { type: DataTypes.UUID, allowNull: false, field: 'organization_id' },
  frameworkId: { type: DataTypes.UUID, allowNull: false, field: 'framework_id' },
  frequency: { type: DataTypes.ENUM('quarterly', 'semi_annual', 'annual'), allowNull: false },
  titleTemplate: { type: DataTypes.STRING(500), allowNull: false, field: 'title_template' },
  assigneeUserIds: { type: DataTypes.JSONB, allowNull: false, defaultValue: [], field: 'assignee_user_ids' },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
  nextDueDate: { type: DataTypes.DATEONLY, allowNull: false, field: 'next_due_date' },
  createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
}, {
  tableName: 'audit_schedules',
  underscored: true,
  timestamps: true,
});

AuditSchedule.associate = (models) => {
  AuditSchedule.belongsTo(models.Organization, { foreignKey: 'organizationId', as: 'organization' });
  AuditSchedule.belongsTo(models.Framework, { foreignKey: 'frameworkId', as: 'framework' });
  AuditSchedule.belongsTo(models.User, { foreignKey: 'createdBy', as: 'creator' });
};

export default AuditSchedule;
