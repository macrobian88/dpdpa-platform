import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { resolveOrg } from '../middleware/resolveOrg.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { resolveAudit } from '../middleware/resolveAudit.js';
import {
  listEvidenceHandler,
  previewEvidenceHandler,
  versionsHandler,
  downloadAllHandler,
} from '../controllers/evidence.js';

function resolveOrgFromUser(req, _res, next) {
  if (req.user.isPlatformAdmin) {
    req.orgId = req.query.org_id || req.user.memberships?.[0]?.orgId;
  } else {
    req.orgId = req.user.memberships?.[0]?.orgId;
  }
  next();
}

const auditEvidenceRouter = Router();

// GET /api/audits/:auditId/evidence — list all evidence with filters
auditEvidenceRouter.get(
  '/:auditId/evidence',
  auth,
  resolveOrgFromUser,
  resolveTenant,
  resolveAudit,
  listEvidenceHandler,
);

// GET /api/audits/:auditId/evidence/download-all — zip download
auditEvidenceRouter.get(
  '/:auditId/evidence/download-all',
  auth,
  resolveOrgFromUser,
  resolveTenant,
  resolveAudit,
  downloadAllHandler,
);

const evidenceRouter = Router();

// GET /api/evidence/:id/preview — pre-signed URL for clean evidence
evidenceRouter.get(
  '/:id/preview',
  auth,
  resolveOrgFromUser,
  resolveTenant,
  previewEvidenceHandler,
);

// GET /api/evidence/:id/versions — all versions of this evidence file
evidenceRouter.get(
  '/:id/versions',
  auth,
  resolveOrgFromUser,
  resolveTenant,
  versionsHandler,
);

export { auditEvidenceRouter, evidenceRouter };
