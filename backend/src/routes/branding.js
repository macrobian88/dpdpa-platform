import { Router } from 'express';
import multer from 'multer';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveOrg } from '../middleware/resolveOrg.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { updateBrandingSchema, brandingParamsSchema } from '../validators/branding.js';
import {
  getBrandingHandler,
  updateBrandingHandler,
  uploadLogoHandler,
  uploadFaviconHandler,
  emailPreviewHandler,
} from '../controllers/branding.js';

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['image/png', 'image/jpeg', 'image/svg+xml', 'image/x-icon', 'image/vnd.microsoft.icon'];
    cb(null, allowed.includes(file.mimetype));
  },
});

const brandingRouter = Router({ mergeParams: true });

brandingRouter.get(
  '/',
  auth,
  validate(brandingParamsSchema, 'params'),
  resolveOrg(),
  resolveTenant,
  getBrandingHandler,
);

brandingRouter.patch(
  '/',
  auth,
  authorize('platform_admin', 'org_admin'),
  csrfProtect,
  validate(brandingParamsSchema, 'params'),
  validate(updateBrandingSchema),
  resolveOrg(),
  resolveTenant,
  updateBrandingHandler,
);

brandingRouter.post(
  '/logo',
  auth,
  authorize('platform_admin', 'org_admin'),
  csrfProtect,
  validate(brandingParamsSchema, 'params'),
  resolveOrg(),
  resolveTenant,
  upload.single('file'),
  uploadLogoHandler,
);

brandingRouter.post(
  '/favicon',
  auth,
  authorize('platform_admin', 'org_admin'),
  csrfProtect,
  validate(brandingParamsSchema, 'params'),
  resolveOrg(),
  resolveTenant,
  upload.single('file'),
  uploadFaviconHandler,
);

brandingRouter.get(
  '/email-preview',
  auth,
  authorize('platform_admin', 'org_admin'),
  validate(brandingParamsSchema, 'params'),
  resolveOrg(),
  resolveTenant,
  emailPreviewHandler,
);

export default brandingRouter;
