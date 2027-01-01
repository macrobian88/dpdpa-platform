import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * @typedef {Object} RefreshTokenAttributes
 * @property {string} id
 * @property {string} userId
 * @property {string} tokenHash
 * @property {Date} expiresAt
 * @property {boolean} revoked
 * @property {object|null} deviceInfo
 * @property {string|null} ipAddress
 */
const RefreshToken = sequelize.define('RefreshToken', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'user_id',
    references: { model: 'users', key: 'id' },
  },
  tokenHash: {
    type: DataTypes.STRING(255),
    allowNull: false,
    field: 'token_hash',
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: false,
    field: 'expires_at',
  },
  revoked: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false,
  },
  deviceInfo: {
    type: DataTypes.JSONB,
    allowNull: true,
    field: 'device_info',
  },
  ipAddress: {
    type: DataTypes.STRING(45),
    allowNull: true,
    field: 'ip_address',
  },
}, {
  tableName: 'refresh_tokens',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

RefreshToken.associate = (models) => {
  RefreshToken.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
};

export default RefreshToken;
