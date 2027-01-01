import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * @typedef {Object} ActivityLogAttributes
 * @property {string} id
 * @property {string} userId
 * @property {string} action
 * @property {string} entityType
 * @property {string} entityId
 * @property {string|null} orgId
 * @property {string|null} sourceEventId
 * @property {object} details
 * @property {string|null} ipAddress
 * @property {string|null} userAgent
 * @property {Date} createdAt
 */
const ActivityLog = sequelize.define('ActivityLog', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  userId: { type: DataTypes.UUID, allowNull: false, field: 'user_id' },
  action: { type: DataTypes.STRING(100), allowNull: false },
  entityType: { type: DataTypes.STRING(50), allowNull: false, field: 'entity_type' },
  entityId: { type: DataTypes.UUID, allowNull: false, field: 'entity_id' },
  orgId: { type: DataTypes.UUID, field: 'org_id' },
  sourceEventId: { type: DataTypes.UUID, field: 'source_event_id' },
  details: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  ipAddress: { type: DataTypes.STRING(45), field: 'ip_address' },
  userAgent: { type: DataTypes.STRING(512), field: 'user_agent' },
}, {
  tableName: 'activity_logs',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

ActivityLog.associate = (models) => {
  ActivityLog.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
  ActivityLog.belongsTo(models.Organization, { foreignKey: 'orgId', as: 'organization' });
};

export default ActivityLog;
