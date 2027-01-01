import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const QueryMessage = sequelize.define('QueryMessage', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  queryId: { type: DataTypes.UUID, allowNull: false, field: 'query_id' },
  senderId: { type: DataTypes.UUID, allowNull: false, field: 'sender_id' },
  message: { type: DataTypes.TEXT, allowNull: false },
}, {
  tableName: 'query_messages',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

QueryMessage.associate = (models) => {
  QueryMessage.belongsTo(models.Query, { foreignKey: 'queryId', as: 'query' });
  QueryMessage.belongsTo(models.User, { foreignKey: 'senderId', as: 'sender' });
  QueryMessage.hasMany(models.QueryAttachment, { foreignKey: 'queryMessageId', as: 'attachments' });
};

export default QueryMessage;
