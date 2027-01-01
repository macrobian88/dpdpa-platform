import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const AuditSectionDelegate = sequelize.define('AuditSectionDelegate', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  auditId: { type: DataTypes.UUID, allowNull: false, field: 'audit_id' },
  sectionId: { type: DataTypes.UUID, allowNull: false, field: 'section_id' },
  userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
  createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
}, {
  tableName: 'audit_section_delegates',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

AuditSectionDelegate.associate = (models) => {
  AuditSectionDelegate.belongsTo(models.Audit, { foreignKey: 'auditId', as: 'audit' });
  AuditSectionDelegate.belongsTo(models.FrameworkSection, { foreignKey: 'sectionId', as: 'section' });
  AuditSectionDelegate.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
  AuditSectionDelegate.belongsTo(models.User, { foreignKey: 'createdBy', as: 'creator' });
};

export default AuditSectionDelegate;
