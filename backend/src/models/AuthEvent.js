import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const AuthEvent = sequelize.define('AuthEvent', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    field: 'user_id',
  },
  emailOrPhone: {
    type: DataTypes.STRING(255),
    field: 'email_or_phone',
  },
  eventType: {
    type: DataTypes.ENUM(
      'otp_requested', 'otp_verified', 'login_success', 'login_failed',
      'otp_brute_force', 'account_locked', 'logout', 'session_expired',
      'force_logout_all',
    ),
    allowNull: false,
    field: 'event_type',
  },
  ipAddress: {
    type: DataTypes.STRING(45),
    field: 'ip_address',
  },
  userAgent: {
    type: DataTypes.STRING(512),
    field: 'user_agent',
  },
  metadata: {
    type: DataTypes.JSONB,
    defaultValue: {},
  },
}, {
  tableName: 'auth_events',
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

AuthEvent.associate = (models) => {
  AuthEvent.belongsTo(models.User, { foreignKey: 'user_id' });
};

export default AuthEvent;
