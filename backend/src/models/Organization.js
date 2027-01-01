import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * Tenant-scoped table: has tenant_id, has RLS.
 * For root orgs: tenant_id = id. For sub-orgs: tenant_id = root parent's id.
 * @typedef {Object} OrganizationAttributes
 * @property {string} id
 * @property {string} tenantId
 * @property {string} name
 * @property {string|null} parentOrgId
 * @property {string|null} industry
 * @property {'micro'|'small'|'medium'|'large'|'enterprise'|null} size
 * @property {string|null} cin
 * @property {string|null} gstin
 * @property {boolean} isSdf
 * @property {Date|null} sdfEffectiveDate
 * @property {string|null} primaryContactName
 * @property {string|null} primaryContactEmail
 * @property {string|null} primaryContactPhone
 * @property {string|null} addressLine1
 * @property {string|null} addressLine2
 * @property {string|null} city
 * @property {string|null} state
 * @property {string|null} pincode
 * @property {'active'|'suspended'|'inactive'|'deleted'} status
 * @property {Date|null} suspendedAt
 * @property {string|null} suspendedReason
 */
const Organization = sequelize.define('Organization', {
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
  name: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  parentOrgId: {
    type: DataTypes.UUID,
    allowNull: true,
    field: 'parent_org_id',
    references: { model: 'organizations', key: 'id' },
  },
  industry: {
    type: DataTypes.STRING(255),
    allowNull: true,
  },
  size: {
    type: DataTypes.ENUM('micro', 'small', 'medium', 'large', 'enterprise'),
    allowNull: true,
  },
  cin: {
    type: DataTypes.STRING(21),
    allowNull: true,
  },
  gstin: {
    type: DataTypes.STRING(15),
    allowNull: true,
  },
  isSdf: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'is_sdf',
  },
  sdfEffectiveDate: {
    type: DataTypes.DATEONLY,
    allowNull: true,
    field: 'sdf_effective_date',
  },
  primaryContactName: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'primary_contact_name',
  },
  primaryContactEmail: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'primary_contact_email',
  },
  primaryContactPhone: {
    type: DataTypes.STRING(20),
    allowNull: true,
    field: 'primary_contact_phone',
  },
  addressLine1: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'address_line1',
  },
  addressLine2: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'address_line2',
  },
  city: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  state: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  pincode: {
    type: DataTypes.STRING(10),
    allowNull: true,
  },
  status: {
    type: DataTypes.ENUM('active', 'suspended', 'inactive', 'deleted'),
    defaultValue: 'active',
    allowNull: false,
  },
  deletedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'deleted_at',
  },
  suspendedAt: {
    type: DataTypes.DATE,
    allowNull: true,
    field: 'suspended_at',
  },
  suspendedReason: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'suspended_reason',
  },
}, {
  tableName: 'organizations',
  underscored: true,
  timestamps: true,
});

Organization.associate = (models) => {
  Organization.hasMany(models.Organization, { foreignKey: 'parentOrgId', as: 'subOrgs' });
  Organization.belongsTo(models.Organization, { foreignKey: 'parentOrgId', as: 'parentOrg' });
  Organization.hasMany(models.UserMembership, { foreignKey: 'organizationId', as: 'memberships' });
};

export default Organization;
