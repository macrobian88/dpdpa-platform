import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const TenantSetting = sequelize.define('TenantSetting', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  settingKey: { type: DataTypes.STRING(255), allowNull: false, field: 'setting_key' },
  settingValue: { type: DataTypes.JSONB, allowNull: false, defaultValue: {}, field: 'setting_value' },
  updatedBy: { type: DataTypes.UUID, field: 'updated_by' },
}, {
  tableName: 'tenant_settings',
  underscored: true,
  timestamps: true,
});

TenantSetting.associate = (models) => {
  TenantSetting.belongsTo(models.Organization, { foreignKey: 'tenantId', as: 'tenant' });
  TenantSetting.belongsTo(models.User, { foreignKey: 'updatedBy', as: 'updater' });
};

export default TenantSetting;
