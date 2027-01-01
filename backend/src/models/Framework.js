import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * Platform-level table: NO tenant_id, NO RLS.
 * @typedef {Object} FrameworkAttributes
 * @property {string} id
 * @property {string} name
 * @property {string|null} description
 * @property {string|null} type
 * @property {string} version
 * @property {'draft'|'published'|'archived'} status
 * @property {boolean} isDefault
 * @property {string|null} createdBy
 */
const Framework = sequelize.define('Framework', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  name: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  type: {
    type: DataTypes.STRING(100),
    allowNull: true,
  },
  version: {
    type: DataTypes.STRING(50),
    allowNull: false,
    defaultValue: '1.0',
  },
  status: {
    type: DataTypes.ENUM('draft', 'published', 'archived'),
    allowNull: false,
    defaultValue: 'draft',
  },
  isDefault: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'is_default',
  },
  createdBy: {
    type: DataTypes.UUID,
    allowNull: true,
    field: 'created_by',
    references: { model: 'users', key: 'id' },
  },
}, {
  tableName: 'frameworks',
  underscored: true,
  timestamps: true,
});

Framework.associate = (models) => {
  Framework.hasMany(models.FrameworkSection, { foreignKey: 'frameworkId', as: 'sections' });
  Framework.belongsTo(models.User, { foreignKey: 'createdBy', as: 'creator' });
};

export default Framework;
