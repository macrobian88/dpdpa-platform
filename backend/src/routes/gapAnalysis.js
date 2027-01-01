import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { csrfProtect } from '../middleware/csrf.js';
import {
  getGapAnalysisHandler,
  createRemediationHandler,
  updateRemediationHandler,
  exportGapAnalysisHandler,
  remediationProgressHandler,
} from '../controllers/gapAnalysis.js';

const auditGapRouter = Router();
const remediationRouter = Router();

/**
 * Inline middleware: resolve orgId from the user's first membership
 * (same pattern used by auditReport routes).
 */
function resolveOrgFromUser(req, _res, next) {
  if (req.user.isPlatformAdmin) {
    req.orgId = req.query.org_id || req.user.memberships?.[0]?.orgId;
  } else {
    req.orgId = req.user.memberships?.[0]?.orgId;
  }
  next();
}

// GET /api/audits/:auditId/gap-analysis
auditGapRouter.get(
  '/:auditId/gap-analysis',
  auth,
  resolveOrgFromUser,
  resolveTenant,
  authorize('platform_admin', 'assessment_executive', 'org_admin', 'org_executive_rw', 'org_executive_ro'),
  getGapAnalysisHandler
);

// GET /api/audits/:auditId/gap-analysis/export?format=pdf|csv
auditGapRouter.get(
  '/:auditId/gap-analysis/export',
  auth,
  resolveOrgFromUser,
  resolveTenant,
  authorize('platform_admin', 'assessment_executive', 'org_admin', 'org_executive_rw', 'org_executive_ro'),
  exportGapAnalysisHandler
);

// POST /api/audits/:auditId/remediation
auditGapRouter.post(
  '/:auditId/remediation',
  auth,
  resolveOrgFromUser,
  resolveTenant,
  csrfProtect,
  authorize('platform_admin', 'assessment_executive', 'org_admin', 'org_executive_rw'),
  createRemediationHandler
);

// GET /api/audits/:auditId/remediation-progress
auditGapRouter.get(
  '/:auditId/remediation-progress',
  auth,
  resolveOrgFromUser,
  resolveTenant,
  authorize('platform_admin', 'assessment_executive', 'org_admin', 'org_executive_rw', 'org_executive_ro'),
  remediationProgressHandler
);

// PATCH /api/remediation/:id
remediationRouter.patch(
  '/:id',
  auth,
  resolveOrgFromUser,
  resolveTenant,
  csrfProtect,
  authorize('platform_admin', 'assessment_executive', 'org_admin', 'org_executive_rw'),
  updateRemediationHandler
);

export { auditGapRouter, remediationRouter };
