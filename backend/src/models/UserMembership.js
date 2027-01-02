import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * Platform-level table: NO tenant_id, NO RLS.
 * A user can have different roles in different organizations.
 * @typedef {Object} UserMembershipAttributes
 * @property {string} id
 * @property {string} userId
 * @property {string} organizationId
 * @property {'assessment_executive'|'org_admin'|'org_executive_rw'|'org_executive_ro'} role
 */
const UserMembership = sequelize.define('UserMembership', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  userId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'user_id',
    references: { model: 'users', key: 'id' },
  },
  organizationId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'organization_id',
    references: { model: 'organizations', key: 'id' },
  },
  role: {
    type: DataTypes.ENUM('assessment_executive', 'org_admin', 'org_executive_rw', 'org_executive_ro'),
    allowNull: false,
  },
}, {
  tableName: 'user_memberships',
  underscored: true,
  timestamps: true,
  indexes: [
    { unique: true, fields: ['user_id', 'organization_id'] },
  ],
});

UserMembership.associate = (models) => {
  UserMembership.belongsTo(models.User, { foreignKey: 'userId', as: 'user' });
  UserMembership.belongsTo(models.Organization, { foreignKey: 'organizationId', as: 'organization' });
};

export default UserMembership;
