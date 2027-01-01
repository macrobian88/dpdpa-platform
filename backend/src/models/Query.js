import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const Query = sequelize.define('Query', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  queryRef: { type: DataTypes.STRING(20), allowNull: false, unique: true, field: 'query_ref' },
  auditId: { type: DataTypes.UUID, allowNull: false, field: 'audit_id' },
  controlId: { type: DataTypes.UUID, field: 'control_id' },
  raisedBy: { type: DataTypes.UUID, allowNull: false, field: 'raised_by' },
  subject: { type: DataTypes.STRING(255), allowNull: false },
  description: { type: DataTypes.TEXT, allowNull: false },
  priority: { type: DataTypes.STRING(10), allowNull: false },
  slaDeadline: { type: DataTypes.DATE, field: 'sla_deadline' },
  slaRemainingSeconds: { type: DataTypes.INTEGER, field: 'sla_remaining_seconds' },
  status: { type: DataTypes.STRING(20), allowNull: false, defaultValue: 'open' },
  escalationLevel: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0, field: 'escalation_level' },
  closedBy: { type: DataTypes.UUID, field: 'closed_by' },
  closedAt: { type: DataTypes.DATE, field: 'closed_at' },
}, {
  tableName: 'queries',
  underscored: true,
  timestamps: true,
});

Query.associate = (models) => {
  Query.belongsTo(models.Audit, { foreignKey: 'auditId', as: 'audit' });
  Query.belongsTo(models.FrameworkControl, { foreignKey: 'controlId', as: 'control' });
  Query.belongsTo(models.User, { foreignKey: 'raisedBy', as: 'raisedByUser' });
  Query.belongsTo(models.User, { foreignKey: 'closedBy', as: 'closedByUser' });
  Query.hasMany(models.QueryMessage, { foreignKey: 'queryId', as: 'messages' });
};

export default Query;
