import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * Platform-level table: NO tenant_id, NO RLS.
 * @typedef {Object} ControlQuestionAttributes
 * @property {string} id
 * @property {string} controlId
 * @property {string} questionText
 * @property {'text'|'yes_no'|'file_upload'|'date'|'number'|'multi_choice'|'multi_select'} fieldType
 * @property {object|null} options
 * @property {boolean} isRequired
 * @property {number} displayOrder
 */
const ControlQuestion = sequelize.define('ControlQuestion', {
  id: {
    type: DataTypes.UUID,
    defaultValue: DataTypes.UUIDV4,
    primaryKey: true,
  },
  controlId: {
    type: DataTypes.UUID,
    allowNull: false,
    field: 'control_id',
    references: { model: 'framework_controls', key: 'id' },
  },
  questionText: {
    type: DataTypes.TEXT,
    allowNull: false,
    field: 'question_text',
  },
  fieldType: {
    type: DataTypes.ENUM('text', 'yes_no', 'file_upload', 'date', 'number', 'multi_choice', 'multi_select'),
    allowNull: false,
    defaultValue: 'text',
    field: 'field_type',
  },
  options: {
    type: DataTypes.JSONB,
    allowNull: true,
  },
  isRequired: {
    type: DataTypes.BOOLEAN,
    allowNull: false,
    defaultValue: false,
    field: 'is_required',
  },
  displayOrder: {
    type: DataTypes.INTEGER,
    allowNull: false,
    defaultValue: 0,
    field: 'display_order',
  },
}, {
  tableName: 'control_questions',
  underscored: true,
  timestamps: true,
});

ControlQuestion.associate = (models) => {
  ControlQuestion.belongsTo(models.FrameworkControl, { foreignKey: 'controlId', as: 'control' });
};

export default ControlQuestion;
