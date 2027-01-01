import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const PlatformEvidenceTemplate = sequelize.define('PlatformEvidenceTemplate', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  controlId: { type: DataTypes.UUID, field: 'control_id' },
  name: { type: DataTypes.STRING(255), allowNull: false },
  description: { type: DataTypes.TEXT },
  filePath: { type: DataTypes.STRING(1000), allowNull: false, field: 'file_path' },
  fileName: { type: DataTypes.STRING(500), allowNull: false, field: 'file_name' },
  createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
}, {
  tableName: 'platform_evidence_templates',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

PlatformEvidenceTemplate.associate = (models) => {
  PlatformEvidenceTemplate.belongsTo(models.FrameworkControl, { foreignKey: 'controlId', as: 'control' });
  PlatformEvidenceTemplate.belongsTo(models.User, { foreignKey: 'createdBy', as: 'creator' });
};

export default PlatformEvidenceTemplate;
