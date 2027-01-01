import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { resolveOrg } from '../middleware/resolveOrg.js';
import { authorize } from '../middleware/authorize.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import {
  createOrgSchema,
  updateOrgSchema,
  toggleSdfSchema,
  listOrgsQuerySchema,
} from '../validators/organizations.js';
import {
  createOrgHandler,
  listOrgsHandler,
  getOrgHandler,
  updateOrgHandler,
  toggleSdfHandler,
} from '../controllers/organizations.js';

const router = Router();

router.post(
  '/',
  auth,
  authorize('platform_admin'),
  csrfProtect,
  validate(createOrgSchema),
  createOrgHandler,
);

router.get(
  '/',
  auth,
  validate(listOrgsQuerySchema, 'query'),
  listOrgsHandler,
);

router.get(
  '/:id',
  auth,
  resolveOrg('id'),
  authorize('org_admin', 'org_executive_rw', 'org_executive_ro', 'assessment_executive'),
  getOrgHandler,
);

router.patch(
  '/:id',
  auth,
  resolveOrg('id'),
  authorize('org_admin'),
  csrfProtect,
  validate(updateOrgSchema),
  updateOrgHandler,
);

router.patch(
  '/:id/sdf',
  auth,
  authorize('platform_admin'),
  csrfProtect,
  validate(toggleSdfSchema),
  toggleSdfHandler,
);

export default router;
