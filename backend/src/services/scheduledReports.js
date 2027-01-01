import { Op } from 'sequelize';
import ScheduledReport from '../models/ScheduledReport.js';
import User from '../models/User.js';
import { PAGINATION } from '../config/constants.js';

/**
 * List all scheduled reports with pagination.
 * @param {{ page?: number, limit?: number, is_active?: boolean }} params
 * @returns {Promise<{ data: object[], meta: object }>}
 */
export async function listScheduledReports({ page = PAGINATION.DEFAULT_PAGE, limit = PAGINATION.DEFAULT_LIMIT, is_active } = {}) {
  const where = {};
  if (is_active !== undefined) where.isActive = is_active;

  const offset = (page - 1) * limit;
  const { count: total, rows } = await ScheduledReport.findAndCountAll({
    where,
    include: [{ model: User, as: 'creator', attributes: ['id', 'name', 'email'] }],
    order: [['createdAt', 'DESC']],
    limit,
    offset,
  });

  return {
    data: rows,
    meta: { total, page, limit, totalPages: Math.ceil(total / limit) },
  };
}

/**
 * Get a scheduled report by ID.
 * @param {string} id
 * @returns {Promise<object|null>}
 */
export async function getScheduledReport(id) {
  return ScheduledReport.findByPk(id, {
    include: [{ model: User, as: 'creator', attributes: ['id', 'name', 'email'] }],
  });
}

/**
 * Create a new scheduled report.
 * @param {object} data
 * @param {string} userId
 * @returns {Promise<object>}
 */
export async function createScheduledReport(data, userId) {
  const report = await ScheduledReport.create({
    name: data.name,
    reportType: data.report_type,
    frequency: data.frequency,
    dayOfWeek: data.day_of_week ?? null,
    dayOfMonth: data.day_of_month ?? null,
    recipients: data.recipients,
    filters: data.filters || {},
    isActive: data.is_active !== undefined ? data.is_active : true,
    createdBy: userId,
  });

  return getScheduledReport(report.id);
}

/**
 * Update a scheduled report.
 * @param {string} id
 * @param {object} updates
 * @returns {Promise<object|null>}
 */
export async function updateScheduledReport(id, updates) {
  const report = await ScheduledReport.findByPk(id);
  if (!report) return null;

  const fields = {};
  if (updates.name !== undefined) fields.name = updates.name;
  if (updates.report_type !== undefined) fields.reportType = updates.report_type;
  if (updates.frequency !== undefined) fields.frequency = updates.frequency;
  if (updates.day_of_week !== undefined) fields.dayOfWeek = updates.day_of_week;
  if (updates.day_of_month !== undefined) fields.dayOfMonth = updates.day_of_month;
  if (updates.recipients !== undefined) fields.recipients = updates.recipients;
  if (updates.filters !== undefined) fields.filters = updates.filters;
  if (updates.is_active !== undefined) fields.isActive = updates.is_active;

  await report.update(fields);
  return getScheduledReport(id);
}

/**
 * Delete a scheduled report.
 * @param {string} id
 * @returns {Promise<boolean>}
 */
export async function deleteScheduledReport(id) {
  const deleted = await ScheduledReport.destroy({ where: { id } });
  return deleted > 0;
}

/**
 * Find all active scheduled reports that are due to run now.
 * Weekly reports: check day_of_week matches current day.
 * Monthly reports: check day_of_month matches current date.
 * @returns {Promise<object[]>}
 */
export async function findDueReports() {
  const now = new Date();
  const dayOfWeek = now.getUTCDay();
  const dayOfMonth = now.getUTCDate();

  const reports = await ScheduledReport.findAll({
    where: { isActive: true },
  });

  return reports.filter((r) => {
    if (r.frequency === 'weekly' && r.dayOfWeek === dayOfWeek) return true;
    if (r.frequency === 'monthly' && r.dayOfMonth === dayOfMonth) return true;
    return false;
  });
}

/**
 * Mark a report as having run.
 * @param {string} id
 */
export async function markReportRun(id) {
  await ScheduledReport.update({ lastRunAt: new Date() }, { where: { id } });
}
