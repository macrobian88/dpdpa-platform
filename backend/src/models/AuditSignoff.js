import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const AuditSignoff = sequelize.define('AuditSignoff', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  auditId: { type: DataTypes.UUID, allowNull: false, field: 'audit_id' },
  userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
  role: { type: DataTypes.STRING(20), allowNull: false },
  signedAt: { type: DataTypes.DATE, field: 'signed_at' },
  ipAddress: { type: DataTypes.STRING(45), field: 'ip_address' },
  otpVerified: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'otp_verified' },
}, {
  tableName: 'audit_signoffs',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

AuditSignoff.associate = (models) => {
  AuditSignoff.belongsTo(models.Audit, { foreignKey: 'auditId', as: 'audit' });
  AuditSignoff.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
};

export default AuditSignoff;
