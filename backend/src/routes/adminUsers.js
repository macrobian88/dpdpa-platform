import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { csrfProtect } from '../middleware/csrf.js';
import {
  listUsersHandler,
  getUserHandler,
  createUserHandler,
  updateUserHandler,
  deactivateUserHandler,
  listUserMembershipsHandler,
  addMembershipHandler,
  removeMembershipHandler,
  listUserSessionsHandler,
  deleteUserSessionHandler,
  deleteAllUserSessionsHandler,
  listUserAuthEventsHandler,
  listOrganizationsHandler,
} from '../controllers/adminUsers.js';

const router = Router();

router.get('/organizations', auth, authorize('platform_admin'), listOrganizationsHandler);

router.get('/users', auth, authorize('platform_admin'), listUsersHandler);
router.post('/users', auth, authorize('platform_admin'), csrfProtect, createUserHandler);
router.get('/users/:id', auth, authorize('platform_admin'), getUserHandler);
router.put('/users/:id', auth, authorize('platform_admin'), csrfProtect, updateUserHandler);
router.put('/users/:id/deactivate', auth, authorize('platform_admin'), csrfProtect, deactivateUserHandler);

router.get('/users/:userId/memberships', auth, authorize('platform_admin'), listUserMembershipsHandler);
router.post('/users/:userId/memberships', auth, authorize('platform_admin'), csrfProtect, addMembershipHandler);
router.delete('/users/:userId/memberships/:membershipId', auth, authorize('platform_admin'), csrfProtect, removeMembershipHandler);

router.get('/users/:userId/sessions', auth, authorize('platform_admin'), listUserSessionsHandler);
router.delete('/users/:userId/sessions/:sessionId', auth, authorize('platform_admin'), csrfProtect, deleteUserSessionHandler);
router.delete('/users/:userId/sessions', auth, authorize('platform_admin'), csrfProtect, deleteAllUserSessionsHandler);

router.get('/users/:userId/auth-events', auth, authorize('platform_admin'), listUserAuthEventsHandler);

export default router;
