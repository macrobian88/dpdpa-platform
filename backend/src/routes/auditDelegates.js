import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { resolveAudit } from '../middleware/resolveAudit.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { createDelegateSchema } from '../validators/auditDelegates.js';
import { createDelegatesHandler, listDelegatesHandler, removeDelegateHandler } from '../controllers/auditDelegates.js';

const router = Router();

// POST /api/audits/:auditId/delegates — assign user to section(s)
router.post(
  '/:auditId/delegates',
  auth,
  resolveTenant,
  resolveAudit,
  csrfProtect,
  authorize('platform_admin', 'org_admin'),
  validate(createDelegateSchema),
  createDelegatesHandler,
);

// GET /api/audits/:auditId/delegates — list all delegations
router.get(
  '/:auditId/delegates',
  auth,
  resolveTenant,
  resolveAudit,
  authorize('platform_admin', 'org_admin', 'assessment_executive'),
  listDelegatesHandler,
);

// DELETE /api/audits/:auditId/delegates/:id — remove delegation
router.delete(
  '/:auditId/delegates/:id',
  auth,
  resolveTenant,
  resolveAudit,
  csrfProtect,
  authorize('platform_admin', 'org_admin'),
  removeDelegateHandler,
);

export default router;
