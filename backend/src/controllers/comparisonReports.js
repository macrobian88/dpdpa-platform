import { compareAudits, compareOrgs } from '../services/comparisonReports.js';
import logger from '../utils/logger.js';

/**
 * GET /api/reports/compare-audits?audit_id_1=&audit_id_2=
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function compareAuditsHandler(req, res) {
  try {
    const { audit_id_1, audit_id_2 } = req.query;
    const result = await compareAudits(audit_id_1, audit_id_2, req.user);
    return res.json({ data: result });
  } catch (err) {
    logger.error('Audit comparison failed', err);
    return res.status(err.status || 500).json({
      error: err.message || 'Failed to compare audits',
      correlationId: req.correlationId,
    });
  }
}

/**
 * GET /api/reports/compare-orgs?framework_id=&org_ids[]=&org_ids[]=
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function compareOrgsHandler(req, res) {
  try {
    const { framework_id, org_ids } = req.query;
    const result = await compareOrgs(framework_id, org_ids, req.user);
    return res.json({ data: result });
  } catch (err) {
    logger.error('Org comparison failed', err);
    return res.status(err.status || 500).json({
      error: err.message || 'Failed to compare organizations',
      correlationId: req.correlationId,
    });
  }
}
