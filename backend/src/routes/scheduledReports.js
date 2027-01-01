import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { authorize } from '../middleware/authorize.js';
import { csrfProtect } from '../middleware/csrf.js';
import { validate } from '../middleware/validate.js';
import { createScheduledReportSchema, updateScheduledReportSchema } from '../validators/scheduledReports.js';
import {
  listHandler,
  getHandler,
  createHandler,
  updateHandler,
  deleteHandler,
  runNowHandler,
} from '../controllers/scheduledReports.js';

const router = Router();

router.get('/', auth, authorize('platform_admin'), listHandler);
router.get('/:id', auth, authorize('platform_admin'), getHandler);
router.post('/', auth, csrfProtect, authorize('platform_admin'), validate(createScheduledReportSchema), createHandler);
router.put('/:id', auth, csrfProtect, authorize('platform_admin'), validate(updateScheduledReportSchema), updateHandler);
router.delete('/:id', auth, csrfProtect, authorize('platform_admin'), deleteHandler);
router.post('/:id/run', auth, csrfProtect, authorize('platform_admin'), runNowHandler);

export default router;
