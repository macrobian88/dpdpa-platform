import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { csrfProtect } from '../middleware/csrf.js';
import {
  listNotificationsHandler,
  markReadHandler,
  markAllReadHandler,
  unreadCountHandler,
} from '../controllers/notifications.js';

const router = Router();

// GET /api/notifications — list notifications (paginated)
router.get('/', auth, resolveTenant, listNotificationsHandler);

// GET /api/notifications/unread-count — unread badge count
router.get('/unread-count', auth, resolveTenant, unreadCountHandler);

// PATCH /api/notifications/read-all — mark all as read
router.patch('/read-all', auth, resolveTenant, csrfProtect, markAllReadHandler);

// PATCH /api/notifications/:id/read — mark single as read
router.patch('/:id/read', auth, resolveTenant, csrfProtect, markReadHandler);

export default router;
