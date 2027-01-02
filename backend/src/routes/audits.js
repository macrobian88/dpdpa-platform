import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveOrg } from '../middleware/resolveOrg.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { resolveAudit } from '../middleware/resolveAudit.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { createAuditSchema, updateAuditStatusSchema, addAssigneeSchema, listAuditsSchema } from '../validators/audits.js';
import {
  applySdfHandler,
  createAuditHandler,
  listAuditsHandler,
  getAuditHandler,
  updateAuditStatusHandler,
  addAssigneeHandler,
  removeAssigneeHandler,
} from '../controllers/audits.js';

const router = Router();

// POST /api/orgs/:orgId/audits — create audit (org-scoped route)
export const orgAuditRouter = Router({ mergeParams: true });
orgAuditRouter.post(
  '/',
  auth,
  resolveOrg(),
  authorize('platform_admin', 'org_admin', 'dpo'),
  resolveTenant,
  csrfProtect,
  validate(createAuditSchema),
  createAuditHandler,
);

// GET /api/audits — list all audits (platform-wide, filtered by role)
router.get(
  '/',
  auth,
  validate(listAuditsSchema, 'query'),
  listAuditsHandler,
);

// GET /api/audits/:id — get audit detail
router.get(
  '/:id',
  auth,
  resolveTenant,
  resolveAudit,
  getAuditHandler,
);

// POST /api/audits/:id/apply-sdf — add SDF-only controls to existing audit
router.post(
  '/:id/apply-sdf',
  auth,
  resolveTenant,
  resolveAudit,
  csrfProtect,
  authorize('platform_admin'),
  applySdfHandler,
);

// PATCH /api/audits/:id/status — change audit status
router.patch(
  '/:id/status',
  auth,
  resolveTenant,
  resolveAudit,
  csrfProtect,
  authorize('platform_admin', 'org_admin', 'dpo', 'lead_assessor'),
  validate(updateAuditStatusSchema),
  updateAuditStatusHandler,
);

// POST /api/audits/:id/assignees — add assignee
router.post(
  '/:id/assignees',
  auth,
  resolveTenant,
  resolveAudit,
  csrfProtect,
  authorize('platform_admin', 'org_admin', 'dpo'),
  validate(addAssigneeSchema),
  addAssigneeHandler,
);

// DELETE /api/audits/:id/assignees/:userId — remove assignee
router.delete(
  '/:id/assignees/:userId',
  auth,
  resolveTenant,
  resolveAudit,
  csrfProtect,
  authorize('platform_admin', 'org_admin', 'dpo'),
  removeAssigneeHandler,
);

export default router;
