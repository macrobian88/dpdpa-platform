import { Queue } from 'bullmq';
import Notification from '../models/Notification.js';
import NotificationPreference from '../models/NotificationPreference.js';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';
import logger from '../utils/logger.js';

let emailQueue;
function getEmailQueue() {
  if (!emailQueue) emailQueue = new Queue(QUEUES.EMAIL, { connection: redis });
  return emailQueue;
}

const TYPE_TEMPLATE_MAP = {
  query_raised: 'query-raised',
  query_escalated: 'query-escalated',
  audit_status_changed: 'audit-status',
  audit_created: 'audit-status',
  sla_escalation: 'query-escalated',
  user_invited: 'invitation',
  signoff_requested: 'audit-status',
};

/**
 * Creates a notification record, checks the user's email preference,
 * and either enqueues an immediate email or leaves it for the digest job.
 * @param {{ tenantId: string, userId: string, type: string, title: string, message: string, referenceType?: string, referenceId?: string, sourceEventId?: string, templateData?: object }} params
 * @param {import('sequelize').Transaction} [transaction]
 * @returns {Promise<object>} the created Notification
 */
export async function createNotification(params, transaction) {
  const { tenantId, userId, type, title, message, referenceType, referenceId, sourceEventId, templateData } = params;

  const notification = await Notification.create(
    { tenantId, userId, type, title, message, referenceType, referenceId, sourceEventId },
    transaction ? { transaction } : undefined,
  );

  try {
    const pref = await NotificationPreference.findOne({
      where: { userId, notificationType: type },
    });

    const emailEnabled = pref ? pref.emailEnabled : true;
    const frequency = pref ? pref.emailFrequency : 'immediate';

    if (emailEnabled && frequency === 'immediate') {
      const { default: User } = await import('../models/User.js');
      const user = await User.findByPk(userId, { attributes: ['email', 'name'] });
      if (user?.email) {
        const template = TYPE_TEMPLATE_MAP[type];
        const jobData = template
          ? { to: user.email, subject: title, template, templateData: templateData || {}, tenantId, notificationId: notification.id }
          : { to: user.email, subject: title, html: `<p>${message}</p>`, notificationId: notification.id };
        await getEmailQueue().add('notification-email', jobData);
        await notification.update({ emailSent: true }, transaction ? { transaction } : undefined);
      }
    }
  } catch (err) {
    logger.error(`Failed to process email for notification ${notification.id}`, err);
  }

  return notification;
}

/**
 * Creates notifications for all users with a given role in an org.
 * @param {string} tenantId
 * @param {string} orgId
 * @param {string} role
 * @param {{ type: string, title: string, message: string, referenceType?: string, referenceId?: string, sourceEventId?: string, templateData?: object }} data
 * @param {import('sequelize').Transaction} [transaction]
 */
export async function notifyByRole(tenantId, orgId, role, data, transaction) {
  const { default: UserMembership } = await import('../models/UserMembership.js');
  const memberships = await UserMembership.findAll({
    where: { organizationId: orgId, role },
    attributes: ['userId'],
  });

  for (const m of memberships) {
    await createNotification({ tenantId, userId: m.userId, ...data }, transaction);
  }
}

/**
 * Creates notifications for all platform admins.
 * @param {string} tenantId
 * @param {{ type: string, title: string, message: string, referenceType?: string, referenceId?: string, sourceEventId?: string, templateData?: object }} data
 * @param {import('sequelize').Transaction} [transaction]
 */
export async function notifyPlatformAdmins(tenantId, data, transaction) {
  const { default: User } = await import('../models/User.js');
  const admins = await User.findAll({
    where: { isPlatformAdmin: true },
    attributes: ['id'],
  });

  for (const admin of admins) {
    await createNotification({ tenantId, userId: admin.id, ...data }, transaction);
  }
}
