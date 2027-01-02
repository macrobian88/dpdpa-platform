import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { resolveOrg } from '../middleware/resolveOrg.js';
import { resolveTenant } from '../middleware/resolveTenant.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import {
  updatePlatformSettingsSchema,
  updateTenantSettingsSchema,
  orgSettingsParamsSchema,
  deleteTenantSettingParamsSchema,
} from '../validators/settings.js';
import {
  listPlatformSettingsHandler,
  updatePlatformSettingsHandler,
  getOrgSettingsHandler,
  updateOrgSettingsHandler,
  deleteOrgSettingHandler,
} from '../controllers/settings.js';

/**
 * Platform settings — /api/settings/platform
 * platform_admin only.
 */
const platformSettingsRouter = Router();

platformSettingsRouter.get(
  '/',
  auth,
  authorize('platform_admin'),
  listPlatformSettingsHandler,
);

platformSettingsRouter.patch(
  '/',
  auth,
  authorize('platform_admin'),
  csrfProtect,
  validate(updatePlatformSettingsSchema),
  updatePlatformSettingsHandler,
);

/**
 * Org settings — /api/organizations/:orgId/settings
 * org_admin, platform_admin.
 */
const orgSettingsRouter = Router({ mergeParams: true });

orgSettingsRouter.get(
  '/',
  auth,
  authorize('platform_admin', 'org_admin'),
  validate(orgSettingsParamsSchema, 'params'),
  resolveOrg(),
  resolveTenant,
  getOrgSettingsHandler,
);

orgSettingsRouter.patch(
  '/',
  auth,
  authorize('platform_admin', 'org_admin'),
  csrfProtect,
  validate(orgSettingsParamsSchema, 'params'),
  validate(updateTenantSettingsSchema),
  resolveOrg(),
  resolveTenant,
  updateOrgSettingsHandler,
);

orgSettingsRouter.delete(
  '/:key',
  auth,
  authorize('platform_admin', 'org_admin'),
  csrfProtect,
  validate(deleteTenantSettingParamsSchema, 'params'),
  resolveOrg(),
  resolveTenant,
  deleteOrgSettingHandler,
);

export { platformSettingsRouter, orgSettingsRouter };
