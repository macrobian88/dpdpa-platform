import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const TenantEvidenceTemplate = sequelize.define('TenantEvidenceTemplate', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  controlId: { type: DataTypes.UUID, field: 'control_id' },
  name: { type: DataTypes.STRING(255), allowNull: false },
  description: { type: DataTypes.TEXT },
  filePath: { type: DataTypes.STRING(1000), allowNull: false, field: 'file_path' },
  fileName: { type: DataTypes.STRING(500), allowNull: false, field: 'file_name' },
  createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
}, {
  tableName: 'tenant_evidence_templates',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

TenantEvidenceTemplate.associate = (models) => {
  TenantEvidenceTemplate.belongsTo(models.FrameworkControl, { foreignKey: 'controlId', as: 'control' });
  TenantEvidenceTemplate.belongsTo(models.User, { foreignKey: 'createdBy', as: 'creator' });
};

export default TenantEvidenceTemplate;
