import { Op } from 'sequelize';
import { Queue } from 'bullmq';
import puppeteer from 'puppeteer';
import { withTenantTransaction } from '../services/tenantContext.js';
import { findDueReports, markReportRun } from '../services/scheduledReports.js';
import Organization from '../models/Organization.js';
import Audit from '../models/Audit.js';
import AuditResponse from '../models/AuditResponse.js';
import Query from '../models/Query.js';
import FrameworkControl from '../models/FrameworkControl.js';
import Framework from '../models/Framework.js';
import redis from '../config/redis.js';
import { QUEUES } from '../config/constants.js';
import logger from '../utils/logger.js';

/**
 * BullMQ processor for scheduled report generation.
 * Runs daily, checks for due scheduled reports, generates PDF, and emails recipients.
 * @param {import('bullmq').Job} job
 */
export default async function scheduledReportProcessor(job) {
  logger.info(`Processing scheduled report job ${job.id}`);

  const dueReports = await findDueReports();

  if (!dueReports.length) {
    logger.info('Scheduled reports: none due');
    return;
  }

  const emailQueue = new Queue(QUEUES.EMAIL, { connection: redis });
  let processed = 0;

  for (const report of dueReports) {
    try {
      const html = await generateReportContent(report);
      const pdfBuffer = await renderPdf(html);
      const dateStr = new Date().toISOString().slice(0, 10);
      const filename = `${report.name.replace(/[^a-zA-Z0-9_-]/g, '_')}_${dateStr}.pdf`;

      for (const recipient of report.recipients) {
        await emailQueue.add('scheduled-report-email', {
          to: recipient,
          subject: `[DPDPA Platform] ${report.name} — ${dateStr}`,
          html: `<p>Hello,</p><p>Please find attached your scheduled report: <strong>${report.name}</strong>.</p><p>Report type: ${report.reportType.replace(/_/g, ' ')}</p><p>Generated: ${dateStr}</p>`,
          attachments: [{
            filename,
            content: pdfBuffer.toString('base64'),
            encoding: 'base64',
            contentType: 'application/pdf',
          }],
        });
      }

      await markReportRun(report.id);
      processed++;
      logger.info(`Scheduled report "${report.name}" (${report.id}) sent to ${report.recipients.length} recipients`);
    } catch (error) {
      logger.error(`Scheduled report "${report.name}" (${report.id}) failed:`, error.message);
    }
  }

  logger.info(`Scheduled reports: ${processed}/${dueReports.length} processed`);
}

/**
 * Renders HTML to PDF via Puppeteer.
 * @param {string} html
 * @returns {Promise<Buffer>}
 */
async function renderPdf(html) {
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox', '--disable-dev-shm-usage'],
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: 'networkidle0' });
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: { top: '20mm', bottom: '20mm', left: '15mm', right: '15mm' },
      displayHeaderFooter: true,
      headerTemplate: '<div></div>',
      footerTemplate: '<div style="font-size:9px;text-align:center;width:100%;color:#9ca3af;">Page <span class="pageNumber"></span> of <span class="totalPages"></span></div>',
    });
    return Buffer.from(pdfBuffer);
  } finally {
    await browser.close();
  }
}

/**
 * Generates HTML content for a scheduled report based on its type.
 * @param {object} report
 * @returns {Promise<string>}
 */
async function generateReportContent(report) {
  const dateStr = new Date().toISOString().slice(0, 10);

  switch (report.reportType) {
    case 'dashboard_summary':
      return buildDashboardSummaryHtml(report, dateStr);
    case 'audit_status':
      return buildAuditStatusHtml(report, dateStr);
    case 'overdue_queries':
      return buildOverdueQueriesHtml(report, dateStr);
    default:
      return `<html><body><h1>Unknown report type: ${report.reportType}</h1></body></html>`;
  }
}

/**
 * Dashboard summary: org counts, audit counts by status, average compliance.
 * @param {object} report
 * @param {string} dateStr
 * @returns {Promise<string>}
 */
async function buildDashboardSummaryHtml(report, dateStr) {
  const orgFilter = report.filters?.org_ids;
  const orgWhere = { status: { [Op.ne]: 'deleted' } };
  if (orgFilter?.length) orgWhere.id = { [Op.in]: orgFilter };

  const orgs = await Organization.findAll({ attributes: ['id', 'tenantId', 'name', 'status', 'isSdf'], where: orgWhere });
  const tenantIds = [...new Set(orgs.map((o) => o.tenantId))];

  let allAudits = [];
  for (const tid of tenantIds) {
    const audits = await withTenantTransaction(tid, async (transaction) => {
      const where = { tenantId: tid };
      if (orgFilter?.length) where.organizationId = { [Op.in]: orgFilter };
      return Audit.findAll({ attributes: ['id', 'organizationId', 'status', 'title'], where, transaction });
    });
    allAudits.push(...audits);
  }

  const auditsByStatus = {};
  for (const a of allAudits) { auditsByStatus[a.status] = (auditsByStatus[a.status] || 0) + 1; }

  let complianceSum = 0;
  let complianceCount = 0;
  const completed = allAudits.filter((a) => a.status === 'completed' || a.status === 'closed');

  for (const audit of completed) {
    const tid = orgs.find((o) => o.id === audit.organizationId)?.tenantId;
    if (!tid) continue;
    const responses = await withTenantTransaction(tid, async (transaction) => {
      return AuditResponse.findAll({
        where: { auditId: audit.id, tenantId: tid },
        include: [{ model: FrameworkControl, as: 'control', attributes: ['riskWeight'] }],
        transaction,
      });
    });
    const score = computeWeightedScore(responses);
    complianceSum += score;
    complianceCount++;
  }

  const avgScore = complianceCount ? Math.round((complianceSum / complianceCount) * 100) / 100 : 0;

  return wrapHtml(`Dashboard Summary — ${dateStr}`, `
    <h2>Organizations</h2>
    <table>
      <tr><td>Total Organizations</td><td><strong>${orgs.length}</strong></td></tr>
      <tr><td>Active</td><td>${orgs.filter((o) => o.status === 'active').length}</td></tr>
      <tr><td>SDF-Designated</td><td>${orgs.filter((o) => o.isSdf).length}</td></tr>
    </table>
    <h2>Audits</h2>
    <table>
      <tr><th>Status</th><th>Count</th></tr>
      ${Object.entries(auditsByStatus).map(([s, c]) => `<tr><td>${s}</td><td>${c}</td></tr>`).join('')}
      <tr><td><strong>Total</strong></td><td><strong>${allAudits.length}</strong></td></tr>
    </table>
    <h2>Compliance</h2>
    <p>Average Weighted Compliance Score (completed audits): <strong>${avgScore}%</strong></p>
  `);
}

/**
 * Audit status: all audits with their status, org, and framework.
 * @param {object} report
 * @param {string} dateStr
 * @returns {Promise<string>}
 */
async function buildAuditStatusHtml(report, dateStr) {
  const orgFilter = report.filters?.org_ids;
  const fwFilter = report.filters?.framework_ids;
  const orgWhere = { status: { [Op.ne]: 'deleted' } };
  if (orgFilter?.length) orgWhere.id = { [Op.in]: orgFilter };

  const orgs = await Organization.findAll({ attributes: ['id', 'tenantId', 'name'], where: orgWhere });
  const tenantIds = [...new Set(orgs.map((o) => o.tenantId))];
  const orgMap = Object.fromEntries(orgs.map((o) => [o.id, o]));

  let allAudits = [];
  for (const tid of tenantIds) {
    const where = { tenantId: tid };
    if (orgFilter?.length) where.organizationId = { [Op.in]: orgFilter };
    if (fwFilter?.length) where.frameworkId = { [Op.in]: fwFilter };
    const audits = await withTenantTransaction(tid, async (transaction) => {
      return Audit.findAll({
        attributes: ['id', 'title', 'status', 'organizationId', 'createdAt'],
        include: [{ model: Framework, as: 'framework', attributes: ['name', 'version'] }],
        where,
        order: [['createdAt', 'DESC']],
        transaction,
      });
    });
    allAudits.push(...audits);
  }

  const rows = allAudits.map((a) => {
    const org = orgMap[a.organizationId];
    return `<tr>
      <td>${org?.name || '—'}</td>
      <td>${a.title}</td>
      <td>${a.framework?.name || '—'} ${a.framework?.version || ''}</td>
      <td>${a.status}</td>
      <td>${new Date(a.createdAt).toISOString().slice(0, 10)}</td>
    </tr>`;
  }).join('');

  return wrapHtml(`Audit Status Report — ${dateStr}`, `
    <p>Total audits: <strong>${allAudits.length}</strong></p>
    <table>
      <tr><th>Organization</th><th>Audit</th><th>Framework</th><th>Status</th><th>Created</th></tr>
      ${rows}
    </table>
  `);
}

/**
 * Overdue queries: open/escalated queries past their SLA deadline.
 * @param {object} report
 * @param {string} dateStr
 * @returns {Promise<string>}
 */
async function buildOverdueQueriesHtml(report, dateStr) {
  const orgFilter = report.filters?.org_ids;
  const orgWhere = { status: { [Op.ne]: 'deleted' } };
  if (orgFilter?.length) orgWhere.id = { [Op.in]: orgFilter };

  const orgs = await Organization.findAll({ attributes: ['id', 'tenantId', 'name'], where: orgWhere });
  const tenantIds = [...new Set(orgs.map((o) => o.tenantId))];
  const orgMap = Object.fromEntries(orgs.map((o) => [o.id, o]));

  const now = new Date();
  let overdueQueries = [];

  for (const tid of tenantIds) {
    const where = {
      tenantId: tid,
      status: { [Op.in]: ['open', 'escalated'] },
      slaDeadline: { [Op.lt]: now },
    };
    const queries = await withTenantTransaction(tid, async (transaction) => {
      return Query.findAll({
        attributes: ['id', 'queryRef', 'subject', 'priority', 'status', 'slaDeadline', 'escalationLevel'],
        include: [{ model: Audit, as: 'audit', attributes: ['id', 'title', 'organizationId'] }],
        where,
        order: [['slaDeadline', 'ASC']],
        transaction,
      });
    });
    overdueQueries.push(...queries);
  }

  const rows = overdueQueries.map((q) => {
    const org = q.audit ? orgMap[q.audit.organizationId] : null;
    const overdueDays = Math.ceil((now - new Date(q.slaDeadline)) / (1000 * 3600 * 24));
    return `<tr>
      <td>${q.queryRef}</td>
      <td>${q.subject}</td>
      <td>${org?.name || '—'}</td>
      <td>${q.priority}</td>
      <td>${q.status} (L${q.escalationLevel})</td>
      <td style="color: red; font-weight: bold;">${overdueDays}d overdue</td>
    </tr>`;
  }).join('');

  return wrapHtml(`Overdue Queries Report — ${dateStr}`, `
    <p>Total overdue queries: <strong style="color: red;">${overdueQueries.length}</strong></p>
    <table>
      <tr><th>Ref</th><th>Subject</th><th>Organization</th><th>Priority</th><th>Status</th><th>Overdue</th></tr>
      ${rows}
    </table>
  `);
}

/**
 * Compute weighted compliance score.
 * @param {Array<{status: string, control: {riskWeight: number}}>} responses
 * @returns {number}
 */
function computeWeightedScore(responses) {
  let compliantWeight = 0;
  let totalWeight = 0;
  for (const r of responses) {
    if (r.status === 'not_applicable') continue;
    const w = r.control?.riskWeight || 5;
    totalWeight += w;
    if (r.status === 'compliant') compliantWeight += w;
    else if (r.status === 'partially_compliant') compliantWeight += w * 0.5;
  }
  return totalWeight === 0 ? 0 : Math.round((compliantWeight / totalWeight) * 10000) / 100;
}

/**
 * Wraps content in a styled HTML document.
 * @param {string} title
 * @param {string} body
 * @returns {string}
 */
function wrapHtml(title, body) {
  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>${title}</title>
<style>
  body { font-family: 'Segoe UI', Helvetica, Arial, sans-serif; color: #1f2937; margin: 30px; font-size: 13px; }
  h1 { color: #1e3a5f; border-bottom: 2px solid #1e3a5f; padding-bottom: 8px; font-size: 22px; }
  h2 { color: #374151; font-size: 16px; margin-top: 24px; }
  table { width: 100%; border-collapse: collapse; margin-top: 12px; }
  th, td { border: 1px solid #d1d5db; padding: 8px 10px; text-align: left; }
  th { background-color: #1e3a5f; color: white; font-size: 12px; text-transform: uppercase; }
  tr:nth-child(even) { background-color: #f9fafb; }
  p { line-height: 1.6; }
  .footer { margin-top: 30px; padding-top: 12px; border-top: 1px solid #e5e7eb; font-size: 11px; color: #9ca3af; }
</style>
</head><body>
  <h1>${title}</h1>
  ${body}
  <div class="footer">Generated by DPDPA Compliance Platform on ${new Date().toISOString()}</div>
</body></html>`;
}
