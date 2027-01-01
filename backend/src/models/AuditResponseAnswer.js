import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

const AuditResponseAnswer = sequelize.define('AuditResponseAnswer', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  tenantId: { type: DataTypes.UUID, allowNull: false, field: 'tenant_id' },
  auditResponseId: { type: DataTypes.UUID, allowNull: false, field: 'audit_response_id' },
  questionId: { type: DataTypes.UUID, allowNull: false, field: 'question_id' },
  answerText: { type: DataTypes.TEXT, field: 'answer_text' },
  answerJson: { type: DataTypes.JSONB, field: 'answer_json' },
}, {
  tableName: 'audit_response_answers',
  underscored: true,
  timestamps: true,
});

AuditResponseAnswer.associate = (models) => {
  AuditResponseAnswer.belongsTo(models.AuditResponse, { foreignKey: 'auditResponseId', as: 'response' });
  AuditResponseAnswer.belongsTo(models.ControlQuestion, { foreignKey: 'questionId', as: 'question' });
};

export default AuditResponseAnswer;
