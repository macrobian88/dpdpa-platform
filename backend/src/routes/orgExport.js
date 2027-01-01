import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { resolveOrg } from '../middleware/resolveOrg.js';
import { authorize } from '../middleware/authorize.js';
import { checkOrgStatus } from '../middleware/checkOrgStatus.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { initiateExportSchema, exportParamsSchema } from '../validators/orgExport.js';
import {
  initiateExportHandler,
  getExportStatusHandler,
  downloadExportHandler,
} from '../controllers/orgExport.js';

const router = Router({ mergeParams: true });

router.post(
  '/',
  auth,
  resolveOrg('orgId'),
  authorize('platform_admin', 'org_admin'),
  checkOrgStatus,
  csrfProtect,
  validate(initiateExportSchema, 'params'),
  initiateExportHandler,
);

router.get(
  '/:exportId/status',
  auth,
  resolveOrg('orgId'),
  authorize('platform_admin', 'org_admin'),
  validate(exportParamsSchema, 'params'),
  getExportStatusHandler,
);

router.get(
  '/:exportId/download',
  auth,
  resolveOrg('orgId'),
  authorize('platform_admin', 'org_admin'),
  checkOrgStatus,
  csrfProtect,
  validate(exportParamsSchema, 'params'),
  downloadExportHandler,
);

export default router;
