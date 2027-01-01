import { checkOverdueSchedules } from '../services/auditSchedule.js';
import logger from '../utils/logger.js';

/**
 * BullMQ processor for the audit-schedule queue.
 * Runs daily to check for overdue schedules and send reminder notifications.
 * @param {import('bullmq').Job} job
 */
export default async function auditScheduleProcessor(job) {
  logger.info(`Processing audit schedule check job ${job.id}`);
  const result = await checkOverdueSchedules();
  logger.info(`Audit schedule check complete: ${result.checked} overdue schedule(s) found`);
  return result;
}
