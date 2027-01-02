import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const PlatformSetting = sequelize.define('PlatformSetting', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  settingKey: { type: DataTypes.STRING(255), allowNull: false, unique: true, field: 'setting_key' },
  settingValue: { type: DataTypes.JSONB, allowNull: false, defaultValue: {}, field: 'setting_value' },
  description: { type: DataTypes.TEXT },
  updatedBy: { type: DataTypes.UUID, field: 'updated_by' },
}, {
  tableName: 'platform_settings',
  underscored: true,
  timestamps: true,
});

PlatformSetting.associate = (models) => {
  PlatformSetting.belongsTo(models.User, { foreignKey: 'updatedBy', as: 'updater' });
};

export default PlatformSetting;
