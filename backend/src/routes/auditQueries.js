import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { resolveAudit } from '../middleware/resolveAudit.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { createQuerySchema, addMessageSchema } from '../validators/auditQueries.js';
import {
  createQueryHandler,
  listQueriesHandler,
  listAllQueriesHandler,
  getQueryDetailHandler,
  addMessageHandler,
  closeQueryHandler,
  escalateQueryHandler,
} from '../controllers/auditQueries.js';

/** Mounted at /api/audits — scoped to an audit */
const auditQueryRouter = Router();

// POST /api/audits/:auditId/queries — raise a query
auditQueryRouter.post(
  '/:auditId/queries',
  auth,
  resolveTenant,
  resolveAudit,
  csrfProtect,
  authorize('platform_admin', 'assessment_executive'),
  validate(createQuerySchema),
  createQueryHandler,
);

// GET /api/audits/:auditId/queries — list queries
auditQueryRouter.get(
  '/:auditId/queries',
  auth,
  resolveTenant,
  resolveAudit,
  authorize('platform_admin', 'org_admin', 'assessment_executive', 'org_executive_rw', 'org_executive_ro'),
  listQueriesHandler,
);

/** Mounted at /api/queries — detail routes by query ID */
const queryRouter = Router();

// GET /api/queries — list all queries (platform-wide)
queryRouter.get(
  '/',
  auth,
  authorize('platform_admin', 'org_admin', 'assessment_executive', 'org_executive_rw', 'org_executive_ro'),
  listAllQueriesHandler,
);

// GET /api/queries/:id — query detail with messages
queryRouter.get(
  '/:id',
  auth,
  resolveTenant,
  authorize('platform_admin', 'org_admin', 'assessment_executive', 'org_executive_rw', 'org_executive_ro'),
  getQueryDetailHandler,
);

// POST /api/queries/:id/messages — add message
queryRouter.post(
  '/:id/messages',
  auth,
  resolveTenant,
  csrfProtect,
  authorize('platform_admin', 'org_admin', 'assessment_executive', 'org_executive_rw'),
  validate(addMessageSchema),
  addMessageHandler,
);

// PATCH /api/queries/:id/close — close query
queryRouter.patch(
  '/:id/close',
  auth,
  resolveTenant,
  csrfProtect,
  authorize('platform_admin', 'assessment_executive'),
  closeQueryHandler,
);

// PATCH /api/queries/:id/escalate — manual escalation
queryRouter.patch(
  '/:id/escalate',
  auth,
  resolveTenant,
  csrfProtect,
  authorize('platform_admin', 'assessment_executive'),
  escalateQueryHandler,
);

export { auditQueryRouter, queryRouter };
