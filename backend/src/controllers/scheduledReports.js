import { Queue } from 'bullmq';
import {
  listScheduledReports,
  getScheduledReport,
  createScheduledReport,
  updateScheduledReport,
  deleteScheduledReport,
} from '../services/scheduledReports.js';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';
import logger from '../utils/logger.js';

/**
 * GET /api/scheduled-reports
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function listHandler(req, res) {
  try {
    const { page, limit, is_active } = req.query;
    const result = await listScheduledReports({
      page: page ? parseInt(page, 10) : undefined,
      limit: limit ? parseInt(limit, 10) : undefined,
      is_active: is_active !== undefined ? is_active === 'true' : undefined,
    });
    res.json(result);
  } catch (error) {
    logger.error('Failed to list scheduled reports:', error.message);
    res.status(500).json({ error: 'Failed to list scheduled reports', correlationId: req.correlationId });
  }
}

/**
 * GET /api/scheduled-reports/:id
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function getHandler(req, res) {
  try {
    const report = await getScheduledReport(req.params.id);
    if (!report) return res.status(404).json({ error: 'Scheduled report not found', correlationId: req.correlationId });
    res.json({ data: report });
  } catch (error) {
    logger.error('Failed to get scheduled report:', error.message);
    res.status(500).json({ error: 'Failed to get scheduled report', correlationId: req.correlationId });
  }
}

/**
 * POST /api/scheduled-reports
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function createHandler(req, res) {
  try {
    const report = await createScheduledReport(req.body, req.user.id);
    res.status(201).json({ data: report });
  } catch (error) {
    logger.error('Failed to create scheduled report:', error.message);
    res.status(500).json({ error: 'Failed to create scheduled report', correlationId: req.correlationId });
  }
}

/**
 * PUT /api/scheduled-reports/:id
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function updateHandler(req, res) {
  try {
    const report = await updateScheduledReport(req.params.id, req.body);
    if (!report) return res.status(404).json({ error: 'Scheduled report not found', correlationId: req.correlationId });
    res.json({ data: report });
  } catch (error) {
    logger.error('Failed to update scheduled report:', error.message);
    res.status(500).json({ error: 'Failed to update scheduled report', correlationId: req.correlationId });
  }
}

/**
 * DELETE /api/scheduled-reports/:id
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function deleteHandler(req, res) {
  try {
    const deleted = await deleteScheduledReport(req.params.id);
    if (!deleted) return res.status(404).json({ error: 'Scheduled report not found', correlationId: req.correlationId });
    res.status(204).end();
  } catch (error) {
    logger.error('Failed to delete scheduled report:', error.message);
    res.status(500).json({ error: 'Failed to delete scheduled report', correlationId: req.correlationId });
  }
}

/**
 * POST /api/scheduled-reports/:id/run
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function runNowHandler(req, res) {
  try {
    const report = await getScheduledReport(req.params.id);
    if (!report) return res.status(404).json({ error: 'Scheduled report not found', correlationId: req.correlationId });

    const queue = new Queue(QUEUES.SCHEDULED_REPORT, { connection: redis });
    const job = await queue.add('run-now', { reportId: report.id, triggeredBy: req.user.id }, { priority: 1 });

    res.json({ data: { jobId: job.id, message: 'Report generation triggered' } });
  } catch (error) {
    logger.error('Failed to trigger scheduled report:', error.message);
    res.status(500).json({ error: 'Failed to trigger report', correlationId: req.correlationId });
  }
}
