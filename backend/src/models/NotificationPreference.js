import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const NotificationPreference = sequelize.define('NotificationPreference', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
  notificationType: { type: DataTypes.STRING(50), allowNull: false, field: 'notification_type' },
  emailEnabled: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true, field: 'email_enabled' },
  emailFrequency: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'immediate', field: 'email_frequency' },
}, {
  tableName: 'notification_preferences',
  underscored: true,
  timestamps: true,
});

NotificationPreference.associate = (models) => {
  NotificationPreference.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
};

export default NotificationPreference;
