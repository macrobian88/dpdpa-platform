import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * @typedef {Object} UserAttributes
 * @property {string} id
 * @property {string} email
 * @property {string|null} phone
 * @property {string|null} name
 * @property {boolean} isPlatformAdmin
 * @property {'active'|'inactive'|'invited'} status
 */
const User = sequelize.define('User', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  email: {
    type: DataTypes.STRING(255),
    allowNull: false,
    unique: true,
  },
  phone: {
    type: DataTypes.STRING(20),
    allowNull: true,
  },
  name: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
  isPlatformAdmin: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_platform_admin',
  },
  status: {
    type: DataTypes.ENUM('active', 'inactive', 'invited'),
    defaultValue: 'invited',
    allowNull: false,
  },
}, {
  tableName: 'users',
  underscored: true,
  timestamps: true,
});

User.associate = (models) => {
  User.hasMany(models.UserMembership, { foreignKey: 'userId', as: 'memberships' });
  User.hasMany(models.OtpToken, { foreignKey: 'userId', as: 'otpTokens' });
  User.hasMany(models.RefreshToken, { foreignKey: 'userId', as: 'refreshTokens' });
};

export default User;
