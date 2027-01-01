import {
  getOrgActivityLogs,
  getPlatformActivityLogs,
  exportActivityLogs,
} from '../services/activityLogs.js';
import { PAGINATION } from '../config/constants.js';
import logger from '../utils/logger.js';

/**
 * GET /api/activity-logs — list activity logs.
 * Platform admin sees all via v_all_activity_logs.
 * Org users see their org's logs via v_org_activity_logs.
 */
export async function listHandler(req, res, next) {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || PAGINATION.DEFAULT_PAGE);
    const limit = Math.min(
      PAGINATION.MAX_LIMIT,
      Math.max(1, parseInt(req.query.limit, 10) || PAGINATION.DEFAULT_LIMIT)
    );

    const filters = {
      page,
      limit,
      action: req.query.action,
      entityType: req.query.entity_type,
      userId: req.query.user_id,
      startDate: req.query.start_date,
      endDate: req.query.end_date,
    };

    if (req.user.isPlatformAdmin) {
      filters.orgId = req.query.org_id;
      const result = await getPlatformActivityLogs(filters);
      return res.json(result);
    }

    if (!req.orgId) {
      return res.status(400).json({ error: 'org_id is required for non-admin users' });
    }

    const result = await getOrgActivityLogs(req.orgId, filters);
    return res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/activity-logs/export — export as CSV.
 */
export async function exportHandler(req, res, next) {
  try {
    const filters = {
      action: req.query.action,
      entityType: req.query.entity_type,
      userId: req.query.user_id,
      startDate: req.query.start_date,
      endDate: req.query.end_date,
    };

    let rows;
    if (req.user.isPlatformAdmin) {
      filters.orgId = req.query.org_id;
      rows = await exportActivityLogs('platform', filters);
    } else {
      if (!req.orgId) {
        return res.status(400).json({ error: 'org_id is required for non-admin users' });
      }
      filters.orgId = req.orgId;
      rows = await exportActivityLogs('org', filters);
    }

    const headers = ['id', 'user_id', 'action', 'entity_type', 'entity_id', 'org_id', 'details', 'ip_address', 'created_at'];
    const csvRows = [headers.join(',')];
    for (const row of rows) {
      csvRows.push(headers.map((h) => {
        const val = row[h];
        if (val === null || val === undefined) return '';
        if (typeof val === 'object') return `"${JSON.stringify(val).replace(/"/g, '""')}"`;
        return `"${String(val).replace(/"/g, '""')}"`;
      }).join(','));
    }

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', 'attachment; filename="activity-logs.csv"');
    return res.send(csvRows.join('\n'));
  } catch (err) {
    next(err);
  }
}
