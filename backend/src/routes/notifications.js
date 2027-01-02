import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { updatePreferencesSchema } from '../validators/notificationPreferences.js';
import {
  listNotificationsHandler,
  markReadHandler,
  markAllReadHandler,
  unreadCountHandler,
  getPreferencesHandler,
  updatePreferencesHandler,
} from '../controllers/notifications.js';

const router = Router();

// GET /api/notifications — list notifications (paginated)
router.get('/', auth, listNotificationsHandler);

// GET /api/notifications/unread-count — unread badge count
router.get('/unread-count', auth, unreadCountHandler);

// GET /api/notifications/preferences — get notification preferences
router.get('/preferences', auth, getPreferencesHandler);

// PATCH /api/notifications/preferences — update notification preferences
router.patch('/preferences', auth, csrfProtect, validate(updatePreferencesSchema), updatePreferencesHandler);

// PATCH /api/notifications/read-all — mark all as read
router.patch('/read-all', auth, csrfProtect, markAllReadHandler);

// PATCH /api/notifications/:id/read — mark single as read
router.patch('/:id/read', auth, csrfProtect, markReadHandler);

export default router;
