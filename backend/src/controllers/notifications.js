import { Op } from 'sequelize';
import { sequelize } from '../config/db.js';
import { withTenantTransaction } from '../services/tenantContext.js';
import Notification from '../models/Notification.js';
import NotificationPreference from '../models/NotificationPreference.js';
import { PAGINATION, NOTIFICATION_TYPES } from '../config/constants.js';

/**
 * Runs a callback within tenant transaction if tenantId is available,
 * otherwise runs it directly (for platform admin without org context).
 */
async function withOptionalTenant(tenantId, callback) {
  if (tenantId) {
    return withTenantTransaction(tenantId, callback);
  }
  return callback(null, sequelize);
}

/**
 * GET /api/notifications — list notifications for current user
 */
export async function listNotificationsHandler(req, res, next) {
  try {
    const { page = PAGINATION.DEFAULT_PAGE, limit = PAGINATION.DEFAULT_LIMIT, isRead } = req.query;
    const pageNum = Math.max(1, parseInt(page, 10) || 1);
    const limitNum = Math.min(Math.max(1, parseInt(limit, 10) || PAGINATION.DEFAULT_LIMIT), PAGINATION.MAX_LIMIT);
    const offset = (pageNum - 1) * limitNum;

    const where = { userId: req.user.id };
    if (isRead === 'true') where.isRead = true;
    if (isRead === 'false') where.isRead = false;

    const { count, rows } = await withOptionalTenant(req.tenantId, async (transaction) => {
      return Notification.findAndCountAll({
        where,
        order: [['createdAt', 'DESC']],
        limit: limitNum,
        offset,
        ...(transaction && { transaction }),
      });
    });

    res.json({
      data: rows,
      meta: {
        total: count,
        page: pageNum,
        limit: limitNum,
        totalPages: Math.ceil(count / limitNum),
      },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/notifications/:id/read — mark single notification as read
 */
export async function markReadHandler(req, res, next) {
  try {
    await withOptionalTenant(req.tenantId, async (transaction) => {
      await Notification.update(
        { isRead: true },
        { where: { id: req.params.id, userId: req.user.id }, ...(transaction && { transaction }) },
      );
    });
    res.json({ data: { success: true } });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/notifications/read-all — mark all as read
 */
export async function markAllReadHandler(req, res, next) {
  try {
    await withOptionalTenant(req.tenantId, async (transaction) => {
      await Notification.update(
        { isRead: true },
        { where: { userId: req.user.id, isRead: false }, ...(transaction && { transaction }) },
      );
    });
    res.json({ data: { success: true } });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/notifications/unread-count — get unread count
 */
export async function unreadCountHandler(req, res, next) {
  try {
    const count = await withOptionalTenant(req.tenantId, async (transaction) => {
      return Notification.count({
        where: { userId: req.user.id, isRead: false },
        ...(transaction && { transaction }),
      });
    });
    res.json({ data: { count } });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/notifications/preferences — get current user's notification preferences
 */
export async function getPreferencesHandler(req, res, next) {
  try {
    const prefs = await NotificationPreference.findAll({
      where: { userId: req.user.id },
      order: [['notificationType', 'ASC']],
    });

    const prefMap = {};
    for (const p of prefs) {
      prefMap[p.notificationType] = {
        emailEnabled: p.emailEnabled,
        emailFrequency: p.emailFrequency,
      };
    }

    const result = NOTIFICATION_TYPES.map((type) => ({
      notificationType: type,
      emailEnabled: prefMap[type]?.emailEnabled ?? true,
      emailFrequency: prefMap[type]?.emailFrequency ?? 'immediate',
    }));

    res.json({ data: result });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/notifications/preferences — update preferences
 * Body: { preferences: [{ notificationType, emailEnabled, emailFrequency }] }
 */
export async function updatePreferencesHandler(req, res, next) {
  try {
    const { preferences } = req.body;

    for (const pref of preferences) {
      await NotificationPreference.upsert({
        userId: req.user.id,
        notificationType: pref.notificationType,
        emailEnabled: pref.emailEnabled ?? true,
        emailFrequency: pref.emailFrequency ?? 'immediate',
      });
    }

    res.json({ data: { success: true } });
  } catch (err) {
    next(err);
  }
}
