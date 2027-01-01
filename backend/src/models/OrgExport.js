import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * Tenant-scoped table: has tenant_id, has RLS.
 * Tracks async org data export jobs.
 * @typedef {Object} OrgExportAttributes
 * @property {string} id
 * @property {string} tenantId
 * @property {string} orgId
 * @property {'pending'|'processing'|'completed'|'failed'} status
 * @property {string|null} s3Key
 * @property {number|null} fileSize
 * @property {string} initiatedBy
 * @property {string|null} errorMessage
 * @property {Date|null} expiresAt
 */
const OrgExport = sequelize.define('OrgExport', {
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
  status: {
    type: DataTypes.ENUM('pending', 'processing', 'completed', 'failed'),
    defaultValue: 'pending',
    allowNull: false,
  },
  s3Key: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 's3_key',
  },
  fileSize: {
    type: DataTypes.BIGINT,
    allowNull: true,
    field: 'file_size',
  },
  initiatedBy: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'initiated_by',
    references: { model: 'users', key: 'id' },
  },
  errorMessage: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'error_message',
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'expires_at',
  },
}, {
  tableName: 'org_exports',
  underscored: true,
  timestamps: true,
});

OrgExport.associate = (models) => {
  OrgExport.belongsTo(models.Organization, { foreignKey: 'orgId', as: 'organization' });
  OrgExport.belongsTo(models.User, { foreignKey: 'initiatedBy', as: 'initiatedByUser' });
};

export default OrgExport;
