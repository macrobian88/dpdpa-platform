import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const UserSession = sequelize.define('UserSession', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'user_id',
  },
  refreshTokenId: {
    type: DataTypes.UUID,
    field: 'refresh_token_id',
  },
  deviceInfo: {
    type: DataTypes.JSONB,
    defaultValue: {},
    field: 'device_info',
  },
  ipAddress: {
    type: DataTypes.STRING(45),
    field: 'ip_address',
  },
  lastActiveAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
    field: 'last_active_at',
  },
  isActive: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    field: 'is_active',
  },
}, {
  tableName: 'user_sessions',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

UserSession.associate = (models) => {
  UserSession.belongsTo(models.User, { foreignKey: 'user_id' });
  UserSession.belongsTo(models.RefreshToken, { foreignKey: 'refresh_token_id' });
};

export default UserSession;
