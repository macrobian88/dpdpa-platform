import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveOrg } from '../middleware/resolveOrg.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import {
  platformAdminHandler,
  assessorHandler,
  orgDashboardHandler,
} from '../controllers/dashboard.js';

const router = Router();

router.get(
  '/platform-admin',
  auth,
  authorize('platform_admin'),
  platformAdminHandler
);

router.get(
  '/assessor',
  auth,
  authorize('platform_admin', 'assessment_executive'),
  assessorHandler
);

/**
 * Inline middleware to extract org_id from query string for resolveOrg.
 */
function extractOrgIdFromQuery(req, _res, next) {
  if (req.query.org_id) req.params.orgId = req.query.org_id;
  next();
}

router.get(
  '/org',
  auth,
  extractOrgIdFromQuery,
  resolveOrg(),
  resolveTenant,
  authorize('platform_admin', 'org_admin', 'assessment_executive', 'org_executive_rw', 'org_executive_ro'),
  orgDashboardHandler
);

export default router;
