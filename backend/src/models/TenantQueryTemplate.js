import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const TenantQueryTemplate = sequelize.define('TenantQueryTemplate', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  name: { type: DataTypes.STRING(255), allowNull: false },
  subject: { type: DataTypes.STRING(255), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false },
  defaultPriority: { type: DataTypes.STRING(10), allowNull: false, field: 'default_priority' },
  defaultSlaDays: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 7, field: 'default_sla_days' },
  createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
  isActive: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'is_active' },
}, {
  tableName: 'tenant_query_templates',
  underscored: true,
  timestamps: true,
});

TenantQueryTemplate.associate = (models) => {
  TenantQueryTemplate.belongsTo(models.User, { foreignKey: 'createdBy', as: 'creator' });
};

export default TenantQueryTemplate;
