import { Op } from 'sequelize';
import { withTenantTransaction } from '../services/tenantContext.js';
import Notification from '../models/Notification.js';
import NotificationPreference from '../models/NotificationPreference.js';
import { PAGINATION, NOTIFICATION_TYPES } from '../config/constants.js';

/**
 * GET /api/notifications — list notifications for current user
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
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

    const { count, rows } = await withTenantTransaction(req.tenantId, async (transaction) => {
      return Notification.findAndCountAll({
        where,
        order: [['createdAt', 'DESC']],
        limit: limitNum,
        offset,
        transaction,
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
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function markReadHandler(req, res, next) {
  try {
    await withTenantTransaction(req.tenantId, async (transaction) => {
      await Notification.update(
        { isRead: true },
        { where: { id: req.params.id, userId: req.user.id }, transaction },
      );
    });
    res.json({ data: { success: true } });
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/notifications/read-all — mark all as read
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function markAllReadHandler(req, res, next) {
  try {
    await withTenantTransaction(req.tenantId, async (transaction) => {
      await Notification.update(
        { isRead: true },
        { where: { userId: req.user.id, isRead: false }, transaction },
      );
    });
    res.json({ data: { success: true } });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/notifications/unread-count — get unread count
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function unreadCountHandler(req, res, next) {
  try {
    const count = await withTenantTransaction(req.tenantId, async (transaction) => {
      return Notification.count({
        where: { userId: req.user.id, isRead: false },
        transaction,
      });
    });
    res.json({ data: { count } });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/notifications/preferences — get current user's notification preferences
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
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
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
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
