import { Op } from 'sequelize';
import { Queue } from 'bullmq';
import Notification from '../models/Notification.js';
import NotificationPreference from '../models/NotificationPreference.js';
import User from '../models/User.js';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';
import logger from '../utils/logger.js';

/**
 * BullMQ processor for notification digest emails.
 * Two repeatable jobs scheduled:
 *   - Daily digest: runs at 8 AM, aggregates last 24h
 *   - Weekly digest: runs Monday 8 AM, aggregates last 7 days
 * @param {import('bullmq').Job} job
 */
export default async function notificationDigestProcessor(job) {
  const { frequency } = job.data; // 'daily_digest' | 'weekly_digest'
  logger.info(`Processing ${frequency} notification digest`);

  const cutoff = new Date();
  if (frequency === 'daily_digest') {
    cutoff.setHours(cutoff.getHours() - 24);
  } else {
    cutoff.setDate(cutoff.getDate() - 7);
  }

  const prefs = await NotificationPreference.findAll({
    where: { emailEnabled: true, emailFrequency: frequency },
    attributes: ['userId'],
    group: ['userId'],
  });

  if (!prefs.length) {
    logger.info(`${frequency}: no users with this preference`);
    return;
  }

  const emailQueue = new Queue(QUEUES.EMAIL, { connection: redis });
  let sent = 0;

  for (const pref of prefs) {
    try {
      const notifications = await Notification.findAll({
        where: {
          userId: pref.userId,
          isRead: false,
          emailSent: false,
          createdAt: { [Op.gte]: cutoff },
        },
        order: [['createdAt', 'DESC']],
        limit: 50,
      });

      if (!notifications.length) continue;

      const user = await User.findByPk(pref.userId, { attributes: ['email', 'name'] });
      if (!user?.email) continue;

      const listItems = notifications
        .map((n) => `<li><strong>${n.title}</strong> — ${n.message}</li>`)
        .join('');

      const periodLabel = frequency === 'daily_digest' ? 'Daily' : 'Weekly';

      await emailQueue.add('digest-email', {
        to: user.email,
        subject: `[DPDPA Platform] ${periodLabel} Notification Digest — ${notifications.length} update${notifications.length > 1 ? 's' : ''}`,
        html: `<p>Hi ${user.name || 'there'},</p><p>Here are your unread notifications:</p><ul>${listItems}</ul>`,
      });

      await Notification.update(
        { emailSent: true },
        { where: { id: { [Op.in]: notifications.map((n) => n.id) } } },
      );

      sent++;
    } catch (err) {
      logger.error(`Digest failed for user ${pref.userId}`, err);
    }
  }

  logger.info(`${frequency} digest complete: sent to ${sent} users`);
}
