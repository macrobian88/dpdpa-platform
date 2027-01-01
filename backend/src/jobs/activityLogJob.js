import logger from '../utils/logger.js';
import outboxProcessor from './outboxProcessor.js';

/**
 * BullMQ processor for the activity-log queue.
 * Delegates to the transactional outbox processor which claims pending events
 * via FOR UPDATE SKIP LOCKED and writes to activity_logs idempotently.
 * @param {import('bullmq').Job} job
 */
export default async function activityLogProcessor(job) {
  logger.debug('Activity log processor triggered — delegating to outbox');
  await outboxProcessor(job);
}
