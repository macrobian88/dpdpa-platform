import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const QueryAttachment = sequelize.define('QueryAttachment', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  queryMessageId: { type: DataTypes.UUID, allowNull: false, field: 'query_message_id' },
  fileName: { type: DataTypes.STRING(255), allowNull: false, field: 'file_name' },
  filePath: { type: DataTypes.STRING(1024), allowNull: false, field: 'file_path' },
  fileSize: { type: DataTypes.INTEGER, allowNull: false, field: 'file_size' },
  mimeType: { type: DataTypes.STRING(100), allowNull: false, field: 'mime_type' },
  uploadedBy: { type: DataTypes.UUID, allowNull: false, field: 'uploaded_by' },
}, {
  tableName: 'query_attachments',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

QueryAttachment.associate = (models) => {
  QueryAttachment.belongsTo(models.QueryMessage, { foreignKey: 'queryMessageId', as: 'queryMessage' });
  QueryAttachment.belongsTo(models.User, { foreignKey: 'uploadedBy', as: 'uploader' });
};

export default QueryAttachment;
