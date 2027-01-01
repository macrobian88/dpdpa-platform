import { Op } from 'sequelize';
import { withTenantTransaction } from './tenantContext.js';
import { createAudit, addAssignee } from './audit.js';
import AuditSchedule from '../models/AuditSchedule.js';
import Organization from '../models/Organization.js';
import Framework from '../models/Framework.js';
import User from '../models/User.js';
import { Queue } from 'bullmq';
import redis from '../config/redis.js';
import logger from '../utils/logger.js';
import { PAGINATION, QUEUES } from '../config/constants.js';

const emailQueue = new Queue(QUEUES.EMAIL, { connection: redis });

/**
 * @param {object} params
 * @param {string} params.tenantId
 * @param {string} params.organizationId
 * @param {string} params.frameworkId
 * @param {string} params.frequency
 * @param {string} params.titleTemplate
 * @param {string[]} params.assigneeUserIds
 * @param {string} params.nextDueDate
 * @param {string} params.userId
 */
export async function createSchedule({ tenantId, organizationId, frameworkId, frequency, titleTemplate, assigneeUserIds, nextDueDate, userId }) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const org = await Organization.findByPk(organizationId, { transaction });
    if (!org || org.status !== 'active') {
      throw Object.assign(new Error('Organization must be active to create a schedule'), { statusCode: 409 });
    }

    const framework = await Framework.findByPk(frameworkId, { transaction });
    if (!framework || framework.status !== 'published') {
      throw Object.assign(new Error('Framework must be published'), { statusCode: 409 });
    }

    const schedule = await AuditSchedule.create({
      tenantId,
      organizationId,
      frameworkId,
      frequency,
      titleTemplate,
      assigneeUserIds: assigneeUserIds || [],
      nextDueDate,
      createdBy: userId,
    }, { transaction });

    return schedule;
  });
}

/**
 * @param {string} organizationId
 * @param {string} tenantId
 * @param {object} query
 */
export async function listSchedules(organizationId, tenantId, query = {}) {
  const page = parseInt(query.page, 10) || PAGINATION.DEFAULT_PAGE;
  const limit = Math.min(parseInt(query.limit, 10) || PAGINATION.DEFAULT_LIMIT, PAGINATION.MAX_LIMIT);
  const offset = (page - 1) * limit;

  return withTenantTransaction(tenantId, async (transaction) => {
    const where = { organizationId };
    if (query.isActive !== undefined) where.isActive = query.isActive === 'true';

    const { count, rows } = await AuditSchedule.findAndCountAll({
      where,
      include: [
        { model: Framework, as: 'framework', attributes: ['id', 'name', 'version'] },
        { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
      ],
      order: [['nextDueDate', 'ASC']],
      limit,
      offset,
      transaction,
    });

    return {
      data: rows,
      meta: { total: count, page, limit, totalPages: Math.ceil(count / limit) },
    };
  });
}

/**
 * @param {string} scheduleId
 * @param {string} tenantId
 * @param {object} updates
 */
export async function updateSchedule(scheduleId, tenantId, updates) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const schedule = await AuditSchedule.findByPk(scheduleId, { transaction, lock: true });
    if (!schedule) throw Object.assign(new Error('Schedule not found'), { statusCode: 404 });

    const allowed = ['frequency', 'titleTemplate', 'assigneeUserIds', 'isActive', 'nextDueDate'];
    const payload = {};
    for (const key of allowed) {
      if (updates[key] !== undefined) payload[key] = updates[key];
    }

    await schedule.update(payload, { transaction });
    return schedule;
  });
}

/**
 * @param {string} scheduleId
 * @param {string} tenantId
 */
export async function deleteSchedule(scheduleId, tenantId) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const schedule = await AuditSchedule.findByPk(scheduleId, { transaction });
    if (!schedule) throw Object.assign(new Error('Schedule not found'), { statusCode: 404 });

    await schedule.destroy({ transaction });
  });
}

/**
 * Calculates the next due date from a given date based on frequency.
 * @param {Date|string} fromDate
 * @param {string} frequency
 * @returns {string} ISO date string (YYYY-MM-DD)
 */
export function calculateNextDueDate(fromDate, frequency) {
  const d = new Date(fromDate);
  switch (frequency) {
    case 'quarterly':
      d.setMonth(d.getMonth() + 3);
      break;
    case 'semi_annual':
      d.setMonth(d.getMonth() + 6);
      break;
    case 'annual':
      d.setFullYear(d.getFullYear() + 1);
      break;
  }
  return d.toISOString().slice(0, 10);
}

/**
 * Expands the title template with date placeholders.
 * @param {string} template - e.g. "DPDPA Audit Q{quarter} {year}"
 * @param {Date} date
 * @returns {string}
 */
function expandTitleTemplate(template, date) {
  const quarter = Math.ceil((date.getMonth() + 1) / 3);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return template
    .replace(/\{quarter\}/gi, String(quarter))
    .replace(/\{year\}/gi, String(year))
    .replace(/\{month\}/gi, month);
}

/**
 * Called when an audit with a schedule-created pattern is closed.
 * Finds the matching schedule and creates the next audit draft.
 * @param {object} audit
 * @param {string} tenantId
 */
export async function onAuditClosed(audit, tenantId) {
  const schedules = await withTenantTransaction(tenantId, async (transaction) => {
    return AuditSchedule.findAll({
      where: {
        organizationId: audit.organizationId,
        frameworkId: audit.frameworkId,
        isActive: true,
      },
      transaction,
    });
  });

  for (const schedule of schedules) {
    try {
      const now = new Date();
      const title = expandTitleTemplate(schedule.titleTemplate, now);

      const nextDue = calculateNextDueDate(now, schedule.frequency);
      const periodStart = now.toISOString().slice(0, 10);

      const newAudit = await createAudit({
        tenantId,
        organizationId: schedule.organizationId,
        frameworkId: schedule.frameworkId,
        title,
        description: `Auto-created by schedule: ${schedule.titleTemplate}`,
        auditPeriodStart: periodStart,
        auditPeriodEnd: nextDue,
        userId: schedule.createdBy,
      });

      for (const userId of schedule.assigneeUserIds || []) {
        try {
          await addAssignee(newAudit.id, tenantId, userId, 'assessor', schedule.createdBy);
        } catch (err) {
          logger.warn(`Failed to add assignee ${userId} to scheduled audit: ${err.message}`);
        }
      }

      await withTenantTransaction(tenantId, async (transaction) => {
        await schedule.update({ nextDueDate: nextDue }, { transaction });
      });

      await sendScheduleNotifications(schedule, newAudit, tenantId);
    } catch (err) {
      logger.error(`Failed to process schedule ${schedule.id} on audit close: ${err.message}`);
    }
  }
}

/**
 * Checks all active schedules for overdue next_due_date and sends reminders.
 * Called by the daily background job.
 */
export async function checkOverdueSchedules() {
  const today = new Date().toISOString().slice(0, 10);

  const overdueSchedules = await AuditSchedule.findAll({
    where: {
      isActive: true,
      nextDueDate: { [Op.lte]: today },
    },
    include: [
      { model: Organization, as: 'organization', attributes: ['id', 'name', 'tenantId'] },
      { model: Framework, as: 'framework', attributes: ['id', 'name', 'version'] },
      { model: User, as: 'creator', attributes: ['id', 'name', 'email'] },
    ],
  });

  for (const schedule of overdueSchedules) {
    try {
      await emailQueue.add('schedule-overdue-reminder', {
        to: schedule.creator?.email,
        subject: `Overdue Audit Schedule: ${schedule.titleTemplate}`,
        html: `<p>The audit schedule "${schedule.titleTemplate}" for organization "${schedule.organization?.name}" is overdue. The next audit was due on ${schedule.nextDueDate}.</p><p>Please create the audit or update the schedule.</p>`,
        text: `The audit schedule "${schedule.titleTemplate}" for organization "${schedule.organization?.name}" is overdue. The next audit was due on ${schedule.nextDueDate}.`,
      });

      for (const userId of schedule.assigneeUserIds || []) {
        const user = await User.findByPk(userId, { attributes: ['email', 'name'] });
        if (user?.email) {
          await emailQueue.add('schedule-overdue-assignee', {
            to: user.email,
            subject: `Overdue Audit Schedule: ${schedule.titleTemplate}`,
            html: `<p>The audit schedule "${schedule.titleTemplate}" for organization "${schedule.organization?.name}" is overdue.</p>`,
            text: `The audit schedule "${schedule.titleTemplate}" for organization "${schedule.organization?.name}" is overdue.`,
          });
        }
      }

      logger.info(`Sent overdue reminder for schedule ${schedule.id}`);
    } catch (err) {
      logger.error(`Failed to send overdue reminder for schedule ${schedule.id}: ${err.message}`);
    }
  }

  return { checked: overdueSchedules.length };
}

/**
 * @param {object} schedule
 * @param {object} newAudit
 * @param {string} tenantId
 */
async function sendScheduleNotifications(schedule, newAudit, tenantId) {
  try {
    for (const userId of schedule.assigneeUserIds || []) {
      const user = await User.findByPk(userId, { attributes: ['email', 'name'] });
      if (user?.email) {
        await emailQueue.add('schedule-audit-created', {
          to: user.email,
          subject: `New Scheduled Audit: ${newAudit.title || 'Untitled'}`,
          html: `<p>A new audit "${newAudit.title}" has been automatically created from the schedule "${schedule.titleTemplate}". Please review and begin your assessment.</p>`,
          text: `A new audit "${newAudit.title}" has been automatically created from the schedule "${schedule.titleTemplate}".`,
        });
      }
    }

    if (schedule.creator?.email) {
      const creator = await User.findByPk(schedule.createdBy, { attributes: ['email', 'name'] });
      if (creator?.email) {
        await emailQueue.add('schedule-audit-created-admin', {
          to: creator.email,
          subject: `Scheduled Audit Created: ${newAudit.title || 'Untitled'}`,
          html: `<p>The scheduled audit "${newAudit.title}" has been automatically created for your organization.</p>`,
          text: `The scheduled audit "${newAudit.title}" has been automatically created for your organization.`,
        });
      }
    }
  } catch (err) {
    logger.error(`Failed to send schedule notifications for schedule ${schedule.id}: ${err.message}`);
  }
}
