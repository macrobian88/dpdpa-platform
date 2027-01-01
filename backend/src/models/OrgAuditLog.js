import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * Tenant-scoped table: has tenant_id, has RLS.
 * Append-only log of changes to organizations.
 * @typedef {Object} OrgAuditLogAttributes
 * @property {string} id
 * @property {string} tenantId
 * @property {string} orgId
 * @property {string} action
 * @property {string|null} changedBy
 * @property {object|null} oldValues
 * @property {object|null} newValues
 */
const OrgAuditLog = sequelize.define('OrgAuditLog', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  tenantId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'tenant_id',
  },
  orgId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'org_id',
    references: { model: 'organizations', key: 'id' },
  },
  action: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
  changedBy: {
    type: DataTypes.UUID,
    allowNull: true,
    field: 'changed_by',
    references: { model: 'users', key: 'id' },
  },
  oldValues: {
    type: DataTypes.JSONB,
    allowNull: true,
    field: 'old_values',
  },
  newValues: {
    type: DataTypes.JSONB,
    allowNull: true,
    field: 'new_values',
  },
}, {
  tableName: 'org_audit_log',
  underscored: true,
  timestamps: true,
  createdAt: 'created_at',
  updatedAt: false,
});

OrgAuditLog.associate = (models) => {
  OrgAuditLog.belongsTo(models.Organization, { foreignKey: 'orgId', as: 'organization' });
  OrgAuditLog.belongsTo(models.User, { foreignKey: 'changedBy', as: 'changedByUser' });
};

export default OrgAuditLog;
