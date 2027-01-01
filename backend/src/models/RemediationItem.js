import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * @typedef {Object} RemediationItemAttributes
 * @property {string} id
 * @property {string} tenantId
 * @property {string} auditId
 * @property {string} controlId
 * @property {string} auditResponseId
 * @property {string} actionDescription
 * @property {string|null} assignedTo
 * @property {Date|null} targetDate
 * @property {'open'|'in_progress'|'resolved'|'deferred'} status
 * @property {string|null} resolutionNotes
 * @property {Date|null} resolvedAt
 * @property {string} createdBy
 */
const RemediationItem = sequelize.define('RemediationItem', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  auditId: { type: DataTypes.UUID, allowNull: false, field: 'audit_id' },
  controlId: { type: DataTypes.UUID, allowNull: false, field: 'control_id' },
  auditResponseId: { type: DataTypes.UUID, allowNull: false, field: 'audit_response_id' },
  actionDescription: { type: DataTypes.TEXT, allowNull: false, field: 'action_description' },
  assignedTo: { type: DataTypes.UUID, field: 'assigned_to' },
  targetDate: { type: DataTypes.DATEONLY, field: 'target_date' },
  status: { type: DataTypes.ENUM('open', 'in_progress', 'resolved', 'deferred'), allowNull: false, defaultValue: 'open' },
  resolutionNotes: { type: DataTypes.TEXT, field: 'resolution_notes' },
  resolvedAt: { type: DataTypes.DATE, field: 'resolved_at' },
  createdBy: { type: DataTypes.UUID, allowNull: false, field: 'created_by' },
}, {
  tableName: 'remediation_items',
  underscored: true,
  timestamps: true,
});

RemediationItem.associate = (models) => {
  RemediationItem.belongsTo(models.Audit, { foreignKey: 'auditId', as: 'audit' });
  RemediationItem.belongsTo(models.FrameworkControl, { foreignKey: 'controlId', as: 'control' });
  RemediationItem.belongsTo(models.AuditResponse, { foreignKey: 'auditResponseId', as: 'response' });
  RemediationItem.belongsTo(models.User, { foreignKey: 'assignedTo', as: 'assignee' });
  RemediationItem.belongsTo(models.User, { foreignKey: 'createdBy', as: 'creator' });
};

export default RemediationItem;
