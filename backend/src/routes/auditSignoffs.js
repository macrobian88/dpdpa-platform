import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { resolveAudit } from '../middleware/resolveAudit.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { verifySignoffSchema } from '../validators/auditSignoffs.js';
import { initiateSignoffHandler, verifySignoffHandler, listSignoffsHandler } from '../controllers/auditSignoffs.js';

const router = Router();

// POST /api/audits/:auditId/signoff — initiate sign-off (sends OTP)
router.post(
  '/:auditId/signoff',
  auth,
  resolveTenant,
  resolveAudit,
  csrfProtect,
  authorize('platform_admin', 'org_admin', 'assessment_executive'),
  initiateSignoffHandler,
);

// POST /api/audits/:auditId/signoff/verify — verify OTP and record sign-off
router.post(
  '/:auditId/signoff/verify',
  auth,
  resolveTenant,
  resolveAudit,
  csrfProtect,
  authorize('platform_admin', 'org_admin', 'assessment_executive'),
  validate(verifySignoffSchema),
  verifySignoffHandler,
);

// GET /api/audits/:auditId/signoffs — list sign-offs
router.get(
  '/:auditId/signoffs',
  auth,
  resolveTenant,
  resolveAudit,
  authorize('platform_admin', 'org_admin', 'assessment_executive'),
  listSignoffsHandler,
);

export default router;
