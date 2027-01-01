import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { queryTemplateSchema, queryTemplateUpdateSchema } from '../validators/queryTemplates.js';
import {
  getMergedTemplatesHandler,
  listPlatformHandler,
  createPlatformHandler,
  updatePlatformHandler,
  deletePlatformHandler,
  listTenantHandler,
  createTenantHandler,
  updateTenantHandler,
  deleteTenantHandler,
} from '../controllers/queryTemplates.js';

const router = Router();

// ---------------------------------------------------------------------------
// Merged (both platform + tenant for an org) — assessors + platform_admin
// ---------------------------------------------------------------------------
router.get(
  '/merged',
  auth,
  resolveTenant,
  authorize('platform_admin', 'assessment_executive'),
  getMergedTemplatesHandler,
);

// ---------------------------------------------------------------------------
// Platform templates — platform_admin only (no RLS, no resolveTenant needed for reads)
// ---------------------------------------------------------------------------
router.get(
  '/platform',
  auth,
  authorize('platform_admin', 'assessment_executive'),
  listPlatformHandler,
);

router.post(
  '/platform',
  auth,
  csrfProtect,
  authorize('platform_admin'),
  validate(queryTemplateSchema),
  createPlatformHandler,
);

router.put(
  '/platform/:id',
  auth,
  csrfProtect,
  authorize('platform_admin'),
  validate(queryTemplateUpdateSchema),
  updatePlatformHandler,
);

router.delete(
  '/platform/:id',
  auth,
  csrfProtect,
  authorize('platform_admin'),
  deletePlatformHandler,
);

// ---------------------------------------------------------------------------
// Tenant templates — platform_admin + assessment_executive (via RLS)
// ---------------------------------------------------------------------------
router.get(
  '/tenant',
  auth,
  resolveTenant,
  authorize('platform_admin', 'assessment_executive'),
  listTenantHandler,
);

router.post(
  '/tenant',
  auth,
  resolveTenant,
  csrfProtect,
  authorize('platform_admin'),
  validate(queryTemplateSchema),
  createTenantHandler,
);

router.put(
  '/tenant/:id',
  auth,
  resolveTenant,
  csrfProtect,
  authorize('platform_admin'),
  validate(queryTemplateUpdateSchema),
  updateTenantHandler,
);

router.delete(
  '/tenant/:id',
  auth,
  resolveTenant,
  csrfProtect,
  authorize('platform_admin'),
  deleteTenantHandler,
);

export default router;
