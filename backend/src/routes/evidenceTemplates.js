import { Router } from 'express';
import multer from 'multer';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { createEvidenceTemplateSchema, updateEvidenceTemplateSchema } from '../validators/evidenceTemplates.js';
import {
  listPlatformHandler,
  getPlatformHandler,
  createPlatformHandler,
  updatePlatformHandler,
  deletePlatformHandler,
  listTenantHandler,
  getTenantHandler,
  createTenantHandler,
  updateTenantHandler,
  deleteTenantHandler,
  controlTemplatesHandler,
  downloadTemplateHandler,
} from '../controllers/evidenceTemplates.js';

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

// --- Platform evidence templates (platform_admin only) ---
const platformTemplateRouter = Router();

platformTemplateRouter.get('/', auth, authorize('platform_admin'), listPlatformHandler);
platformTemplateRouter.get('/:id', auth, authorize('platform_admin'), getPlatformHandler);
platformTemplateRouter.post('/', auth, authorize('platform_admin'), csrfProtect, upload.single('file'), createPlatformHandler);
platformTemplateRouter.put('/:id', auth, authorize('platform_admin'), csrfProtect, validate(updateEvidenceTemplateSchema), updatePlatformHandler);
platformTemplateRouter.delete('/:id', auth, authorize('platform_admin'), csrfProtect, deletePlatformHandler);

// --- Tenant evidence templates (org_admin + platform_admin) ---
const tenantTemplateRouter = Router();

tenantTemplateRouter.get('/', auth, resolveTenant, listTenantHandler);
tenantTemplateRouter.get('/:id', auth, resolveTenant, getTenantHandler);
tenantTemplateRouter.post('/', auth, resolveTenant, csrfProtect, authorize('platform_admin', 'org_admin'), upload.single('file'), createTenantHandler);
tenantTemplateRouter.put('/:id', auth, resolveTenant, csrfProtect, authorize('platform_admin', 'org_admin'), validate(updateEvidenceTemplateSchema), updateTenantHandler);
tenantTemplateRouter.delete('/:id', auth, resolveTenant, csrfProtect, authorize('platform_admin', 'org_admin'), deleteTenantHandler);

// --- Control templates (merged view) ---
const controlTemplateRouter = Router({ mergeParams: true });
controlTemplateRouter.get('/', auth, resolveTenant, controlTemplatesHandler);

// --- Download any template ---
const templateDownloadRouter = Router();
templateDownloadRouter.get('/:id/download', auth, resolveTenant, downloadTemplateHandler);

export { platformTemplateRouter, tenantTemplateRouter, controlTemplateRouter, templateDownloadRouter };
