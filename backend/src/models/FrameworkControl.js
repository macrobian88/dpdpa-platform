import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * Platform-level table: NO tenant_id, NO RLS.
 * @typedef {Object} FrameworkControlAttributes
 * @property {string} id
 * @property {string} sectionId
 * @property {string} controlRef
 * @property {string} title
 * @property {string|null} description
 * @property {string|null} guidance
 * @property {string|null} legalReference
 * @property {boolean} isSdfOnly
 * @property {'simple_status'|'detailed_questionnaire'} responseType
 * @property {number} riskWeight
 * @property {number} displayOrder
 */
const FrameworkControl = sequelize.define('FrameworkControl', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  sectionId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'section_id',
    references: { model: 'framework_sections', key: 'id' },
  },
  controlRef: {
    type: DataTypes.STRING(50),
    allowNull: false,
    field: 'control_ref',
  },
  title: {
    type: DataTypes.STRING(500),
    allowNull: false,
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  guidance: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
  legalReference: {
    type: DataTypes.STRING(255),
    allowNull: true,
    field: 'legal_reference',
  },
  isSdfOnly: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'is_sdf_only',
  },
  responseType: {
    type: DataTypes.ENUM('simple_status', 'detailed_questionnaire'),
    allowNull: false,
    defaultValue: 'simple_status',
    field: 'response_type',
  },
  riskWeight: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 5,
    field: 'risk_weight',
    validate: { min: 1, max: 10 },
  },
  displayOrder: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
    field: 'display_order',
  },
}, {
  tableName: 'framework_controls',
  underscored: true,
  timestamps: true,
});

FrameworkControl.associate = (models) => {
  FrameworkControl.belongsTo(models.FrameworkSection, { foreignKey: 'sectionId', as: 'section' });
  FrameworkControl.hasMany(models.ControlQuestion, { foreignKey: 'controlId', as: 'questions' });
};

export default FrameworkControl;
