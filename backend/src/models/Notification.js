import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const Notification = sequelize.define('Notification', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
  type: { type: DataTypes.STRING(50), allowNull: false },
  title: { type: DataTypes.STRING(255), allowNull: false },
  message: { type: DataTypes.TEXT, allowNull: false },
  referenceType: { type: DataTypes.STRING(50), field: 'reference_type' },
  referenceId: { type: DataTypes.UUID, field: 'reference_id' },
  sourceEventId: { type: DataTypes.UUID, field: 'source_event_id' },
  isRead: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'is_read' },
  emailSent: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false, field: 'email_sent' },
}, {
  tableName: 'notifications',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

Notification.associate = (models) => {
  Notification.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
};

export default Notification;
