import { Router } from 'express';
import multer from 'multer';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { resolveAudit } from '../middleware/resolveAudit.js';
import { resolveResponse } from '../middleware/resolveResponse.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { lockCheck } from '../middleware/lockCheck.js';
import { updateResponseSchema, saveAnswersSchema, reviewResponseSchema, bulkReviewSchema, unlockResponseSchema } from '../validators/auditResponses.js';
import {
  updateResponseHandler,
  saveAnswersHandler,
  uploadEvidenceHandler,
  deleteEvidenceHandler,
  submitResponseHandler,
  reviewResponseHandler,
  bulkReviewHandler,
  unlockResponseHandler,
} from '../controllers/auditResponses.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 },
});

const router = Router();

// PATCH /api/audits/:auditId/responses/:responseId — update response status/notes
router.patch(
  '/:auditId/responses/:responseId',
  auth,
  resolveTenant,
  resolveAudit,
  resolveResponse,
  csrfProtect,
  authorize('platform_admin', 'org_admin', 'org_executive_rw'),
  validate(updateResponseSchema),
  lockCheck,
  updateResponseHandler,
);

// POST /api/audits/:auditId/responses/:responseId/answers — save questionnaire answers
router.post(
  '/:auditId/responses/:responseId/answers',
  auth,
  resolveTenant,
  resolveAudit,
  resolveResponse,
  csrfProtect,
  authorize('platform_admin', 'org_admin', 'org_executive_rw'),
  validate(saveAnswersSchema),
  lockCheck,
  saveAnswersHandler,
);

// POST /api/audits/:auditId/responses/:responseId/evidence — upload evidence file
router.post(
  '/:auditId/responses/:responseId/evidence',
  auth,
  resolveTenant,
  resolveAudit,
  resolveResponse,
  csrfProtect,
  authorize('platform_admin', 'org_admin', 'org_executive_rw'),
  upload.single('file'),
  lockCheck,
  uploadEvidenceHandler,
);

// DELETE /api/audits/:auditId/evidence/:evidenceId — remove evidence
router.delete(
  '/:auditId/evidence/:evidenceId',
  auth,
  resolveTenant,
  resolveAudit,
  csrfProtect,
  authorize('platform_admin', 'org_admin', 'org_executive_rw'),
  lockCheck,
  deleteEvidenceHandler,
);

// PATCH /api/audits/:auditId/responses/:responseId/submit — submit for review
router.patch(
  '/:auditId/responses/:responseId/submit',
  auth,
  resolveTenant,
  resolveAudit,
  resolveResponse,
  csrfProtect,
  authorize('platform_admin', 'org_admin', 'org_executive_rw'),
  lockCheck,
  submitResponseHandler,
);

// PATCH /api/audits/:auditId/responses/:responseId/review — accept or reject response
router.patch(
  '/:auditId/responses/:responseId/review',
  auth,
  resolveTenant,
  resolveAudit,
  resolveResponse,
  csrfProtect,
  authorize('platform_admin', 'assessment_executive'),
  validate(reviewResponseSchema),
  reviewResponseHandler,
);

// POST /api/audits/:auditId/bulk-review — accept or reject multiple responses
router.post(
  '/:auditId/bulk-review',
  auth,
  resolveTenant,
  resolveAudit,
  csrfProtect,
  authorize('platform_admin', 'assessment_executive'),
  validate(bulkReviewSchema),
  bulkReviewHandler,
);

// PATCH /api/audits/:auditId/responses/:responseId/unlock — assessor unlocks a response
router.patch(
  '/:auditId/responses/:responseId/unlock',
  auth,
  resolveTenant,
  resolveAudit,
  resolveResponse,
  csrfProtect,
  authorize('platform_admin', 'assessment_executive'),
  validate(unlockResponseSchema),
  unlockResponseHandler,
);

export default router;
