import { Router } from 'express';
import multer from 'multer';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import {
  createFrameworkSchema,
  updateFrameworkSchema,
  listFrameworksQuerySchema,
  cloneFrameworkSchema,
  createSectionSchema,
  updateSectionSchema,
  createControlSchema,
  updateControlSchema,
  moveControlSchema,
  createQuestionSchema,
  updateQuestionSchema,
} from '../validators/frameworks.js';
import {
  createFrameworkHandler,
  listFrameworksHandler,
  getFrameworkHandler,
  updateFrameworkHandler,
  cloneFrameworkHandler,
  publishFrameworkHandler,
  archiveFrameworkHandler,
} from '../controllers/frameworks.js';
import {
  exportFrameworkHandler,
  exportTemplateHandler,
  importFrameworkHandler,
  confirmImportHandler,
} from '../controllers/frameworkExport.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 }, fileFilter: (req, file, cb) => cb(null, file.mimetype === 'text/csv' || file.originalname.endsWith('.csv')) });
import {
  createSectionHandler,
  listSectionsHandler,
  getSectionHandler,
  updateSectionHandler,
  deleteSectionHandler,
} from '../controllers/frameworkSections.js';
import {
  createControlHandler,
  listControlsHandler,
  getControlHandler,
  updateControlHandler,
  deleteControlHandler,
  moveControlHandler,
} from '../controllers/frameworkControls.js';
import {
  createQuestionHandler,
  listQuestionsHandler,
  getQuestionHandler,
  updateQuestionHandler,
  deleteQuestionHandler,
} from '../controllers/controlQuestions.js';

const router = Router();

// ─── Frameworks ──────────────────────────────────────────────────────────────

router.post(
  '/',
  auth, authorize('platform_admin'), csrfProtect,
  validate(createFrameworkSchema),
  createFrameworkHandler,
);

router.get(
  '/',
  auth,
  validate(listFrameworksQuerySchema, 'query'),
  listFrameworksHandler,
);

router.get('/:id', auth, getFrameworkHandler);

router.patch(
  '/:id',
  auth, authorize('platform_admin'), csrfProtect,
  validate(updateFrameworkSchema),
  updateFrameworkHandler,
);

router.post(
  '/:id/clone',
  auth, authorize('platform_admin'), csrfProtect,
  validate(cloneFrameworkSchema),
  cloneFrameworkHandler,
);

router.patch(
  '/:id/publish',
  auth, authorize('platform_admin'), csrfProtect,
  publishFrameworkHandler,
);

router.patch(
  '/:id/archive',
  auth, authorize('platform_admin'), csrfProtect,
  archiveFrameworkHandler,
);

// ─── Export / Import ────────────────────────────────────────────────────────

router.get('/:id/export', auth, exportFrameworkHandler);

router.get('/:id/export-template', auth, exportTemplateHandler);

router.post(
  '/:id/import',
  auth, authorize('platform_admin'), csrfProtect,
  upload.single('file'),
  importFrameworkHandler,
);

router.post(
  '/:id/import/confirm',
  auth, authorize('platform_admin'), csrfProtect,
  confirmImportHandler,
);

// ─── Sections ────────────────────────────────────────────────────────────────

router.post(
  '/:id/sections',
  auth, authorize('platform_admin'), csrfProtect,
  validate(createSectionSchema),
  createSectionHandler,
);

router.get('/:id/sections', auth, listSectionsHandler);

router.get('/:id/sections/:sectionId', auth, getSectionHandler);

router.patch(
  '/:id/sections/:sectionId',
  auth, authorize('platform_admin'), csrfProtect,
  validate(updateSectionSchema),
  updateSectionHandler,
);

router.delete(
  '/:id/sections/:sectionId',
  auth, authorize('platform_admin'), csrfProtect,
  deleteSectionHandler,
);

// ─── Controls (mounted under /api/sections/:sectionId) ──────────────────────
// These are also mounted separately — see app.js

export const controlRouter = Router({ mergeParams: true });

controlRouter.post(
  '/',
  auth, authorize('platform_admin'), csrfProtect,
  validate(createControlSchema),
  createControlHandler,
);

controlRouter.get('/', auth, listControlsHandler);

controlRouter.get('/:controlId', auth, getControlHandler);

controlRouter.patch(
  '/:controlId',
  auth, authorize('platform_admin'), csrfProtect,
  validate(updateControlSchema),
  updateControlHandler,
);

controlRouter.delete(
  '/:controlId',
  auth, authorize('platform_admin'), csrfProtect,
  deleteControlHandler,
);

// ─── Control move (mounted under /api/controls/:controlId) ──────────────────

export const controlMoveRouter = Router({ mergeParams: true });

controlMoveRouter.patch(
  '/move',
  auth, authorize('platform_admin'), csrfProtect,
  validate(moveControlSchema),
  moveControlHandler,
);

// ─── Questions (mounted under /api/controls/:controlId) ─────────────────────

export const questionRouter = Router({ mergeParams: true });

questionRouter.post(
  '/',
  auth, authorize('platform_admin'), csrfProtect,
  validate(createQuestionSchema),
  createQuestionHandler,
);

questionRouter.get('/', auth, listQuestionsHandler);

questionRouter.get('/:questionId', auth, getQuestionHandler);

questionRouter.patch(
  '/:questionId',
  auth, authorize('platform_admin'), csrfProtect,
  validate(updateQuestionSchema),
  updateQuestionHandler,
);

questionRouter.delete(
  '/:questionId',
  auth, authorize('platform_admin'), csrfProtect,
  deleteQuestionHandler,
);

export default router;
