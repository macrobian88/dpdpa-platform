import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { resolveOrg } from '../middleware/resolveOrg.js';
import { authorize } from '../middleware/authorize.js';
import { checkOrgStatus } from '../middleware/checkOrgStatus.js';
import { csrfProtect } from '../middleware/csrfProtect.js';
import { validate } from '../middleware/validate.js';
import {
  inviteOrgUserSchema,
  updateOrgUserRoleSchema,
  listOrgUsersQuerySchema,
} from '../validators/orgUsers.js';
import {
  inviteOrgUserHandler,
  listOrgUsersHandler,
  updateOrgUserRoleHandler,
} from '../controllers/orgUsers.js';

const router = Router({ mergeParams: true });

router.post(
  '/',
  auth,
  resolveOrg('orgId'),
  authorize('org_admin'),
  checkOrgStatus,
  csrfProtect,
  validate(inviteOrgUserSchema),
  inviteOrgUserHandler
);

router.get(
  '/',
  auth,
  resolveOrg('orgId'),
  authorize('org_admin', 'org_executive_rw', 'org_executive_ro'),
  checkOrgStatus,
  validate(listOrgUsersQuerySchema, 'query'),
  listOrgUsersHandler
);

router.patch(
  '/:userId',
  auth,
  resolveOrg('orgId'),
  authorize('org_admin'),
  checkOrgStatus,
  csrfProtect,
  validate(updateOrgUserRoleSchema),
  updateOrgUserRoleHandler
);

export default router;
