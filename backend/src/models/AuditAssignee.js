import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const AuditAssignee = sequelize.define('AuditAssignee', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  auditId: { type: DataTypes.UUID, allowNull: false, field: 'audit_id' },
  userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
  role: { type: DataTypes.ENUM('lead_assessor', 'assessor'), allowNull: false, defaultValue: 'assessor' },
}, {
  tableName: 'audit_assignees',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

AuditAssignee.associate = (models) => {
  AuditAssignee.belongsTo(models.Audit, { foreignKey: 'auditId', as: 'audit' });
  AuditAssignee.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
};

export default AuditAssignee;
