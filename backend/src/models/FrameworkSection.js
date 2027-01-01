import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * Platform-level table: NO tenant_id, NO RLS.
 * @typedef {Object} FrameworkSectionAttributes
 * @property {string} id
 * @property {string} frameworkId
 * @property {string} title
 * @property {string|null} description
 * @property {number} displayOrder
 * @property {boolean} isSdfOnly
 */
const FrameworkSection = sequelize.define('FrameworkSection', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  frameworkId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'framework_id',
    references: { model: 'frameworks', key: 'id' },
  },
  title: {
    type: DataTypes.STRING(255),
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  displayOrder: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
    field: 'display_order',
  },
  isSdfOnly: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'is_sdf_only',
  },
}, {
  tableName: 'framework_sections',
  underscored: true,
  timestamps: true,
});

FrameworkSection.associate = (models) => {
  FrameworkSection.belongsTo(models.Framework, { foreignKey: 'frameworkId', as: 'framework' });
  FrameworkSection.hasMany(models.FrameworkControl, { foreignKey: 'sectionId', as: 'controls' });
};

export default FrameworkSection;
