import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const AuditEvidence = sequelize.define('AuditEvidence', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  auditResponseId: { type: DataTypes.UUID, allowNull: false, field: 'audit_response_id' },
  fileName: { type: DataTypes.STRING(500), allowNull: false, field: 'file_name' },
  filePath: { type: DataTypes.STRING(1000), allowNull: false, field: 'file_path' },
  fileSize: { type: DataTypes.BIGINT, allowNull: false, field: 'file_size' },
  mimeType: { type: DataTypes.STRING(255), allowNull: false, field: 'mime_type' },
  version: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 1 },
  previousVersionId: { type: DataTypes.UUID, field: 'previous_version_id' },
  scanStatus: { type: DataTypes.ENUM('scanning', 'clean', 'infected', 'scan_failed'), allowNull: false, defaultValue: 'scanning', field: 'scan_status' },
  quarantinePath: { type: DataTypes.STRING(1000), field: 'quarantine_path' },
  permanentPath: { type: DataTypes.STRING(1000), field: 'permanent_path' },
  uploadedBy: { type: DataTypes.UUID, allowNull: false, field: 'uploaded_by' },
}, {
  tableName: 'audit_evidence',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

AuditEvidence.associate = (models) => {
  AuditEvidence.belongsTo(models.AuditResponse, { foreignKey: 'auditResponseId', as: 'response' });
  AuditEvidence.belongsTo(models.User, { foreignKey: 'uploadedBy', as: 'uploader' });
  AuditEvidence.belongsTo(models.AuditEvidence, { foreignKey: 'previousVersionId', as: 'previousVersion' });
  AuditEvidence.hasOne(models.AuditEvidence, { foreignKey: 'previousVersionId', as: 'nextVersion' });
};

export default AuditEvidence;
