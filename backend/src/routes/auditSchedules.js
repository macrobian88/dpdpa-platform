import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveOrg } from '../middleware/resolveOrg.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { createScheduleSchema, updateScheduleSchema } from '../validators/auditSchedules.js';
import {
  createScheduleHandler,
  listSchedulesHandler,
  updateScheduleHandler,
  deleteScheduleHandler,
} from '../controllers/auditSchedules.js';

/** Org-scoped: /api/organizations/:orgId/audit-schedules */
export const orgScheduleRouter = Router({ mergeParams: true });

orgScheduleRouter.post(
  '/',
  auth,
  resolveOrg(),
  authorize('platform_admin', 'org_admin'),
  resolveTenant,
  csrfProtect,
  validate(createScheduleSchema),
  createScheduleHandler,
);

orgScheduleRouter.get(
  '/',
  auth,
  resolveOrg(),
  authorize('platform_admin', 'org_admin', 'dpo'),
  resolveTenant,
  listSchedulesHandler,
);

/** Platform-scoped: /api/audit-schedules/:id */
const router = Router();

router.patch(
  '/:id',
  auth,
  resolveTenant,
  csrfProtect,
  authorize('platform_admin', 'org_admin'),
  validate(updateScheduleSchema),
  updateScheduleHandler,
);

router.delete(
  '/:id',
  auth,
  resolveTenant,
  csrfProtect,
  authorize('platform_admin', 'org_admin'),
  deleteScheduleHandler,
);

export default router;
