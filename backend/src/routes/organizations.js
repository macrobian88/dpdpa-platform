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
  suspendOrgSchema,
  listOrgsQuerySchema,
} from '../validators/organizations.js';
import {
  createSubOrgSchema,
  listSubOrgsQuerySchema,
} from '../validators/subOrgs.js';
import {
  createOrgHandler,
  listOrgsHandler,
  getOrgHandler,
  updateOrgHandler,
  toggleSdfHandler,
} from '../controllers/organizations.js';
import {
  createSubOrgHandler,
  listSubOrgsHandler,
} from '../controllers/subOrgs.js';
import {
  suspendOrgHandler,
  reactivateOrgHandler,
} from '../controllers/orgLifecycle.js';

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

// Lifecycle routes (platform_admin only)
router.patch(
  '/:id/suspend',
  auth,
  authorize('platform_admin'),
  csrfProtect,
  validate(suspendOrgSchema),
  suspendOrgHandler,
);

router.patch(
  '/:id/reactivate',
  auth,
  authorize('platform_admin'),
  csrfProtect,
  reactivateOrgHandler,
);

// Sub-org routes
router.post(
  '/:parentId/sub-orgs',
  auth,
  resolveOrg('parentId'),
  authorize('platform_admin', 'org_admin'),
  csrfProtect,
  validate(createSubOrgSchema),
  createSubOrgHandler,
);

router.get(
  '/:parentId/sub-orgs',
  auth,
  resolveOrg('parentId'),
  authorize('platform_admin', 'org_admin', 'org_executive_rw', 'org_executive_ro', 'assessment_executive'),
  validate(listSubOrgsQuerySchema, 'query'),
  listSubOrgsHandler,
);

export default router;
