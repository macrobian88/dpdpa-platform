import { DataTypes } from 'sequelize';
import { sequelize } from '../config/db.js';

/**
 * @typedef {Object} OutboxEventAttributes
 * @property {string} id
 * @property {string} eventType
 * @property {object} payload
 * @property {'pending'|'processing'|'processed'|'dead_letter'} status
 * @property {number} attempts
 * @property {number} maxAttempts
 * @property {string|null} lastError
 * @property {Date|null} claimedAt
 * @property {Date} nextAttemptAt
 * @property {Date} createdAt
 * @property {Date|null} processedAt
 */
const OutboxEvent = sequelize.define('OutboxEvent', {
  id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
  eventType: { type: DataTypes.STRING(100), allowNull: false, field: 'event_type' },
  payload: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
  status: { type: DataTypes.ENUM('pending', 'processing', 'processed', 'dead_letter'), allowNull: false, defaultValue: 'pending' },
  attempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  maxAttempts: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 5, field: 'max_attempts' },
  lastError: { type: DataTypes.TEXT, field: 'last_error' },
  claimedAt: { type: DataTypes.DATE, field: 'claimed_at' },
  nextAttemptAt: { type: DataTypes.DATE, allowNull: false, defaultValue: DataTypes.NOW, field: 'next_attempt_at' },
  processedAt: { type: DataTypes.DATE, field: 'processed_at' },
}, {
  tableName: 'outbox_events',
  underscored: true,
  timestamps: true,
  updatedAt: false,
});

export default OutboxEvent;
