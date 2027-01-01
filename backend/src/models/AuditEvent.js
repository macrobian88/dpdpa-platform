import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const AuditEvent = sequelize.define('AuditEvent', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  auditId: { type: DataTypes.UUID, allowNull: false, field: 'audit_id' },
  eventType: { type: DataTypes.STRING(100), allowNull: false, field: 'event_type' },
  description: { type: DataTypes.TEXT },
  metadata: { type: DataTypes.JSONB },
  createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
}, {
  tableName: 'audit_events',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

AuditEvent.associate = (models) => {
  AuditEvent.belongsTo(models.Audit, { foreignKey: 'auditId', as: 'audit' });
  AuditEvent.belongsTo(models.User, { foreignKey: 'createdBy', as: 'creator' });
};

export default AuditEvent;
