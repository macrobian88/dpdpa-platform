import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * @typedef {Object} OtpTokenAttributes
 * @property {string} id
 * @property {string} userId
 * @property {string} otpHash
 * @property {'email'|'sms'} type
 * @property {Date} expiresAt
 * @property {number} attempts
 * @property {boolean} used
 */
const OtpToken = sequelize.define('OtpToken', {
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
  otpHash: {
    type: DataTypes.STRING(255),
    allowNull: false,
    field: 'otp_hash',
  },
  type: {
    type: DataTypes.ENUM('email', 'sms'),
    defaultValue: 'email',
    allowNull: false,
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: false,
    field: 'expires_at',
  },
  attempts: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    allowNull: false,
  },
  used: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    allowNull: false,
  },
}, {
  tableName: 'otp_tokens',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

OtpToken.associate = (models) => {
  OtpToken.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
};

export default OtpToken;
