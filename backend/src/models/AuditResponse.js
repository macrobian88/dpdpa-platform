import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const AuditResponse = sequelize.define('AuditResponse', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  auditId: { type: DataTypes.UUID, allowNull: false, field: 'audit_id' },
  controlId: { type: DataTypes.UUID, allowNull: false, field: 'control_id' },
  status: { type: DataTypes.ENUM('not_started', 'in_progress', 'compliant', 'partially_compliant', 'non_compliant', 'not_applicable'), allowNull: false, defaultValue: 'not_started' },
  notes: { type: DataTypes.TEXT },
  respondedBy: { type: DataTypes.UUID, field: 'responded_by' },
  reviewedBy: { type: DataTypes.UUID, field: 'reviewed_by' },
  reviewStatus: { type: DataTypes.ENUM('pending', 'accepted', 'rejected'), field: 'review_status' },
  reviewNotes: { type: DataTypes.TEXT, field: 'review_notes' },
  isLocked: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'is_locked' },
  lockedAt: { type: DataTypes.DATE, field: 'locked_at' },
}, {
  tableName: 'audit_responses',
  underscored: true,
  timestamps: true,
});

AuditResponse.associate = (models) => {
  AuditResponse.belongsTo(models.Audit, { foreignKey: 'auditId', as: 'audit' });
  AuditResponse.belongsTo(models.FrameworkControl, { foreignKey: 'controlId', as: 'control' });
  AuditResponse.belongsTo(models.User, { foreignKey: 'respondedBy', as: 'responder' });
  AuditResponse.belongsTo(models.User, { foreignKey: 'reviewedBy', as: 'reviewer' });
  AuditResponse.hasMany(models.AuditResponseAnswer, { foreignKey: 'auditResponseId', as: 'answers' });
  AuditResponse.hasMany(models.AuditEvidence, { foreignKey: 'auditResponseId', as: 'evidence' });
  AuditResponse.hasMany(models.RemediationItem, { foreignKey: 'auditResponseId', as: 'remediationItems' });
};

export default AuditResponse;
