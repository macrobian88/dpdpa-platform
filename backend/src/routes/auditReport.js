import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { csrfProtect } from '../middleware/csrf.js';
import { generateReportHandler, getReportStatusHandler } from '../controllers/auditReport.js';

const router = Router();

/**
 * Inline middleware: resolve orgId from req.user memberships + audit context.
 * For report routes, we extract the orgId from the tenant context.
 * Platform admins skip org resolution.
 */
function resolveOrgFromAudit(req, _res, next) {
  if (req.user.isPlatformAdmin) {
    req.orgId = req.query.org_id || req.user.memberships?.[0]?.orgId;
  } else {
    req.orgId = req.user.memberships?.[0]?.orgId;
  }
  next();
}

router.post(
  '/:id/report/pdf',
  auth,
  resolveOrgFromAudit,
  resolveTenant,
  csrfProtect,
  generateReportHandler
);

router.get(
  '/:id/report/status',
  auth,
  resolveOrgFromAudit,
  resolveTenant,
  getReportStatusHandler
);

export default router;
