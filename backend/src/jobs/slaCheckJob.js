import { Op } from 'sequelize';
import { Queue } from 'bullmq';
import Query from '../models/Query.js';
import Notification from '../models/Notification.js';
import UserMembership from '../models/UserMembership.js';
import User from '../models/User.js';
import Audit from '../models/Audit.js';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';
import logger from '../utils/logger.js';

/**
 * BullMQ processor for SLA escalation checks.
 * Runs every 15 minutes via a repeatable job.
 * Finds overdue open queries and escalates them level by level.
 * @param {import('bullmq').Job} job
 */
export default async function slaCheckProcessor(job) {
  logger.info(`Processing SLA check job ${job.id}`);

  const overdueQueries = await Query.findAll({
    where: {
      status: { [Op.in]: ['open', 'escalated'] },
      slaDeadline: { [Op.lt]: new Date() },
      slaRemainingSeconds: null,
    },
    include: [
      { model: Audit, as: 'audit', attributes: ['id', 'title', 'organization_id', 'tenant_id'] },
    ],
  });

  if (!overdueQueries.length) {
    logger.info('SLA check: no overdue queries');
    return;
  }

  const emailQueue = new Queue(QUEUES.EMAIL, { connection: redis });
  let escalatedCount = 0;

  for (const query of overdueQueries) {
    try {
      const currentLevel = query.escalationLevel;

      if (currentLevel >= 2) continue;

      const newLevel = currentLevel + 1;
      const updates = { escalationLevel: newLevel };

      if (newLevel >= 2) {
        updates.status = 'escalated';
      }

      await query.update(updates);

      const orgId = query.audit.organization_id;
      const tenantId = query.audit.tenant_id;

      if (newLevel === 1) {
        await notifyByRole(tenantId, orgId, 'org_admin', query, emailQueue);
      } else if (newLevel === 2) {
        await notifyPlatformAdmins(tenantId, query, emailQueue);
      }

      escalatedCount++;
    } catch (err) {
      logger.error(`SLA escalation failed for query ${query.id}`, err);
    }
  }

  logger.info(`SLA check complete: ${escalatedCount} queries escalated`);
}

/**
 * Notifies org users with a specific role about an SLA breach.
 * @param {string} tenantId
 * @param {string} orgId
 * @param {string} role
 * @param {object} query
 * @param {Queue} emailQueue
 */
async function notifyByRole(tenantId, orgId, role, query, emailQueue) {
  const memberships = await UserMembership.findAll({
    where: { organizationId: orgId, role },
    include: [{ model: User, as: 'user', attributes: ['id', 'name', 'email'] }],
  });

  for (const m of memberships) {
    await createEscalationNotification(tenantId, m.user, query, emailQueue);
  }
}

/**
 * Notifies all platform admins about a Level 2 SLA escalation.
 * @param {string} tenantId
 * @param {object} query
 * @param {Queue} emailQueue
 */
async function notifyPlatformAdmins(tenantId, query, emailQueue) {
  const admins = await User.findAll({
    where: { isPlatformAdmin: true },
    attributes: ['id', 'name', 'email'],
  });

  for (const admin of admins) {
    await createEscalationNotification(tenantId, admin, query, emailQueue);
  }
}

/**
 * Creates a notification record and queues an email for an SLA escalation.
 * @param {string} tenantId
 * @param {object} user
 * @param {object} query
 * @param {Queue} emailQueue
 */
async function createEscalationNotification(tenantId, user, query, emailQueue) {
  try {
    await Notification.create({
      tenantId,
      userId: user.id,
      type: 'sla_escalation',
      title: `SLA Breach: ${query.queryRef}`,
      message: `Query "${query.subject}" has breached its SLA deadline (Level ${query.escalationLevel})`,
      referenceType: 'query',
      referenceId: query.id,
    });
  } catch (err) {
    logger.error(`Failed to create escalation notification for user ${user.id}`, err);
  }

  await emailQueue.add('sla-escalation', {
    to: user.email,
    subject: `[SLA Breach] ${query.queryRef}: ${query.subject}`,
    html: `<p>Query <strong>${query.queryRef}</strong> — "${query.subject}" has breached its SLA deadline.</p><p>Escalation Level: ${query.escalationLevel}</p><p>Priority: ${query.priority}</p>`,
  });
}
