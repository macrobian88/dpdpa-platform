import {
  getPlatformAdminDashboard,
  getAssessorDashboard,
  getOrgDashboard,
} from '../services/dashboard.js';

/**
 * GET /api/dashboard/platform-admin
 * Platform admin cross-tenant dashboard.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function platformAdminHandler(req, res) {
  try {
    const data = await getPlatformAdminDashboard();
    return res.json({ data });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load dashboard', correlationId: req.correlationId });
  }
}

/**
 * GET /api/dashboard/assessor
 * Assessor dashboard scoped to assigned audits.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function assessorHandler(req, res) {
  try {
    const data = await getAssessorDashboard(req.user.id);
    return res.json({ data });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load dashboard', correlationId: req.correlationId });
  }
}

/**
 * GET /api/dashboard/org?org_id=:id
 * Org-scoped dashboard.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function orgDashboardHandler(req, res) {
  try {
    const data = await getOrgDashboard(req.tenantId, req.orgId);
    return res.json({ data });
  } catch (err) {
    return res.status(500).json({ error: 'Failed to load dashboard', correlationId: req.correlationId });
  }
}
