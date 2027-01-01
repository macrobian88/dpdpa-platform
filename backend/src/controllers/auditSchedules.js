import { createSchedule, listSchedules, updateSchedule, deleteSchedule } from '../services/auditSchedule.js';
import logger from '../utils/logger.js';

/**
 * POST /api/organizations/:orgId/audit-schedules
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function createScheduleHandler(req, res, next) {
  try {
    const schedule = await createSchedule({
      tenantId: req.tenantId,
      organizationId: req.params.orgId,
      frameworkId: req.body.frameworkId,
      frequency: req.body.frequency,
      titleTemplate: req.body.titleTemplate,
      assigneeUserIds: req.body.assigneeUserIds,
      nextDueDate: req.body.nextDueDate,
      userId: req.user.id,
    });
    res.status(201).json({ data: schedule });
  } catch (err) {
    next(err);
  }
}

/**
 * GET /api/organizations/:orgId/audit-schedules
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function listSchedulesHandler(req, res, next) {
  try {
    const result = await listSchedules(req.params.orgId, req.tenantId, req.query);
    res.json(result);
  } catch (err) {
    next(err);
  }
}

/**
 * PATCH /api/audit-schedules/:id
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function updateScheduleHandler(req, res, next) {
  try {
    const schedule = await updateSchedule(req.params.id, req.tenantId, req.body);
    res.json({ data: schedule });
  } catch (err) {
    next(err);
  }
}

/**
 * DELETE /api/audit-schedules/:id
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 */
export async function deleteScheduleHandler(req, res, next) {
  try {
    await deleteSchedule(req.params.id, req.tenantId);
    res.status(204).end();
  } catch (err) {
    next(err);
  }
}
