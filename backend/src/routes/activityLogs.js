import { Router } from 'express';
import { auth } from '../middleware/auth.js';
import { resolveOrg } from '../middleware/resolveOrg.js';
import { listHandler, exportHandler } from '../controllers/activityLogs.js';

const router = Router();

// GET /api/activity-logs — list (paginated, filtered)
// Platform admin: all logs via platformAuditDb
// Org users: org-scoped via v_org_activity_logs
router.get('/', auth, resolveOrg(), listHandler);

// GET /api/activity-logs/export — CSV export
router.get('/export', auth, resolveOrg(), exportHandler);

export default router;
