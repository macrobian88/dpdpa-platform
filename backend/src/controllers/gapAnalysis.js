import {
  getGapAnalysis,
  createRemediationItem,
  updateRemediationItem,
  getRemediationProgress,
} from '../services/gapAnalysis.js';
import { collectReportData, generateReportHtml } from '../services/auditReport.js';
import { withTenantTransaction } from '../services/tenantContext.js';
import Audit from '../models/Audit.js';
import Organization from '../models/Organization.js';
import AuditResponse from '../models/AuditResponse.js';
import FrameworkControl from '../models/FrameworkControl.js';
import FrameworkSection from '../models/FrameworkSection.js';
import RemediationItem from '../models/RemediationItem.js';
import User from '../models/User.js';
import logger from '../utils/logger.js';

/**
 * GET /api/audits/:auditId/gap-analysis
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function getGapAnalysisHandler(req, res) {
  try {
    const gaps = await getGapAnalysis(req.params.auditId, req.tenantId);
    return res.json({ data: gaps });
  } catch (err) {
    logger.error('Gap analysis fetch failed', err);
    return res.status(err.status || 500).json({
      error: err.message || 'Failed to fetch gap analysis',
      correlationId: req.correlationId,
    });
  }
}

/**
 * POST /api/audits/:auditId/remediation
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function createRemediationHandler(req, res) {
  try {
    const { auditResponseId, controlId, actionDescription, assignedTo, targetDate } = req.body;

    if (!auditResponseId || !actionDescription) {
      return res.status(400).json({
        error: 'auditResponseId and actionDescription are required',
        correlationId: req.correlationId,
      });
    }

    const item = await createRemediationItem({
      tenantId: req.tenantId,
      auditId: req.params.auditId,
      auditResponseId,
      controlId,
      actionDescription,
      assignedTo,
      targetDate,
      createdBy: req.user.id,
    });

    return res.status(201).json({ data: item });
  } catch (err) {
    logger.error('Create remediation item failed', err);
    return res.status(err.status || 500).json({
      error: err.message || 'Failed to create remediation item',
      correlationId: req.correlationId,
    });
  }
}

/**
 * PATCH /api/remediation/:id
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function updateRemediationHandler(req, res) {
  try {
    const item = await updateRemediationItem(req.params.id, req.tenantId, req.body);
    return res.json({ data: item });
  } catch (err) {
    logger.error('Update remediation item failed', err);
    return res.status(err.status || 500).json({
      error: err.message || 'Failed to update remediation item',
      correlationId: req.correlationId,
    });
  }
}

/**
 * GET /api/audits/:auditId/gap-analysis/export?format=pdf|csv
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function exportGapAnalysisHandler(req, res) {
  const format = req.query.format || 'csv';
  const auditId = req.params.auditId;
  const tenantId = req.tenantId;

  try {
    const gaps = await getGapAnalysis(auditId, tenantId);
    const audit = await withTenantTransaction(tenantId, (transaction) =>
      Audit.findByPk(auditId, {
        where: { tenantId },
        include: [{ model: Organization, as: 'organization', attributes: ['name'] }],
        transaction,
      })
    );

    const auditTitle = audit?.title || 'Audit';
    const orgName = audit?.organization?.name || 'Org';
    const safeName = orgName.replace(/[^a-zA-Z0-9]/g, '_');
    const safeTitle = auditTitle.replace(/[^a-zA-Z0-9]/g, '_');
    const dateStr = new Date().toISOString().slice(0, 10);

    if (format === 'csv') {
      const rows = [];
      for (const gap of gaps) {
        if (gap.remediationItems.length === 0) {
          rows.push({
            Section: gap.control.section?.sectionRef || '',
            'Section Title': gap.control.section?.title || '',
            'Control Ref': gap.control.controlRef,
            'Control Title': gap.control.title,
            'Risk Weight': gap.control.riskWeight,
            'Compliance Status': gap.status,
            Notes: gap.notes || '',
            'Remediation Action': '',
            'Assigned To': '',
            'Target Date': '',
            'Remediation Status': '',
            'Resolution Notes': '',
          });
        } else {
          for (const item of gap.remediationItems) {
            rows.push({
              Section: gap.control.section?.sectionRef || '',
              'Section Title': gap.control.section?.title || '',
              'Control Ref': gap.control.controlRef,
              'Control Title': gap.control.title,
              'Risk Weight': gap.control.riskWeight,
              'Compliance Status': gap.status,
              Notes: gap.notes || '',
              'Remediation Action': item.actionDescription,
              'Assigned To': item.assignee?.name || item.assignee?.email || '',
              'Target Date': item.targetDate || '',
              'Remediation Status': item.status,
              'Resolution Notes': item.resolutionNotes || '',
            });
          }
        }
      }

      if (rows.length === 0) {
        rows.push({ Section: '', 'Section Title': '', 'Control Ref': '', 'Control Title': '', 'Risk Weight': '', 'Compliance Status': 'No gaps found', Notes: '', 'Remediation Action': '', 'Assigned To': '', 'Target Date': '', 'Remediation Status': '', 'Resolution Notes': '' });
      }

      const headers = Object.keys(rows[0]);
      const csvLines = [
        headers.map((h) => `"${h}"`).join(','),
        ...rows.map((row) => headers.map((h) => `"${String(row[h] || '').replace(/"/g, '""')}"`).join(',')),
      ];

      const filename = `${safeName}_Gap_Analysis_${safeTitle}_${dateStr}.csv`;
      res.setHeader('Content-Type', 'text/csv');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(csvLines.join('\n'));
    }

    if (format === 'pdf') {
      const html = buildGapAnalysisPdfHtml(gaps, auditTitle, orgName, dateStr);
      const puppeteer = await import('puppeteer');
      const browser = await puppeteer.default.launch({ headless: true, args: ['--no-sandbox', '--disable-setuid-sandbox'] });
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: 'networkidle0' });
      const pdf = await page.pdf({ format: 'A4', printBackground: true, margin: { top: '20mm', bottom: '20mm', left: '15mm', right: '15mm' } });
      await browser.close();

      const filename = `${safeName}_Gap_Analysis_${safeTitle}_${dateStr}.pdf`;
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
      return res.send(pdf);
    }

    return res.status(400).json({ error: 'Invalid format. Use "csv" or "pdf"', correlationId: req.correlationId });
  } catch (err) {
    logger.error('Gap analysis export failed', err);
    return res.status(500).json({
      error: 'Failed to export gap analysis',
      correlationId: req.correlationId,
    });
  }
}

/**
 * GET /api/audits/:auditId/remediation-progress
 * Dashboard widget endpoint.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function remediationProgressHandler(req, res) {
  try {
    const progress = await getRemediationProgress(req.params.auditId, req.tenantId);
    return res.json({ data: progress });
  } catch (err) {
    logger.error('Remediation progress fetch failed', err);
    return res.status(500).json({
      error: 'Failed to fetch remediation progress',
      correlationId: req.correlationId,
    });
  }
}

/** @param {string} s */
function esc(s) { return String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

/**
 * @param {Array} gaps
 * @param {string} auditTitle
 * @param {string} orgName
 * @param {string} dateStr
 * @returns {string}
 */
function buildGapAnalysisPdfHtml(gaps, auditTitle, orgName, dateStr) {
  const statusColor = { non_compliant: '#dc2626', partially_compliant: '#d97706' };
  const statusLabel = { non_compliant: 'Non-Compliant', partially_compliant: 'Partially Compliant' };
  const remLabel = { open: '#ef4444', in_progress: '#3b82f6', resolved: '#22c55e', deferred: '#6b7280' };

  let rows = '';
  for (const gap of gaps) {
    const items = gap.remediationItems || [];
    const span = Math.max(items.length, 1);
    const firstItem = items[0];

    rows += `<tr>
      <td rowspan="${span}">${esc(gap.control.section?.sectionRef)}</td>
      <td rowspan="${span}">${esc(gap.control.controlRef)}</td>
      <td rowspan="${span}">${esc(gap.control.title)}</td>
      <td rowspan="${span}">${gap.control.riskWeight}</td>
      <td rowspan="${span}" style="color:${statusColor[gap.status]}; font-weight:600;">${statusLabel[gap.status]}</td>
      <td>${firstItem ? esc(firstItem.actionDescription) : '—'}</td>
      <td>${firstItem?.assignee ? esc(firstItem.assignee.name || firstItem.assignee.email) : '—'}</td>
      <td>${firstItem?.targetDate || '—'}</td>
      <td>${firstItem ? `<span style="color:${remLabel[firstItem.status]}">${firstItem.status.replace('_', ' ')}</span>` : '—'}</td>
    </tr>`;

    for (let i = 1; i < items.length; i++) {
      const item = items[i];
      rows += `<tr>
        <td>${esc(item.actionDescription)}</td>
        <td>${item.assignee ? esc(item.assignee.name || item.assignee.email) : '—'}</td>
        <td>${item.targetDate || '—'}</td>
        <td><span style="color:${remLabel[item.status]}">${item.status.replace('_', ' ')}</span></td>
      </tr>`;
    }
  }

  return `<!DOCTYPE html><html><head><meta charset="utf-8">
<style>
  body { font-family: 'Segoe UI', Arial, sans-serif; font-size: 11px; color: #1f2937; margin: 0; padding: 20px; }
  h1 { font-size: 20px; color: #1e3a5f; margin-bottom: 4px; }
  .subtitle { color: #6b7280; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; margin-top: 16px; }
  th { background: #1e3a5f; color: white; font-weight: 600; text-align: left; padding: 8px 6px; font-size: 10px; text-transform: uppercase; }
  td { border-bottom: 1px solid #e5e7eb; padding: 6px; vertical-align: top; }
  tr:nth-child(even) { background: #f9fafb; }
  .summary { display: flex; gap: 24px; margin: 16px 0; }
  .stat { background: #f3f4f6; border-radius: 8px; padding: 12px 20px; text-align: center; }
  .stat-value { font-size: 24px; font-weight: 700; }
  .stat-label { font-size: 10px; color: #6b7280; text-transform: uppercase; }
</style></head><body>
<h1>Gap Analysis Report</h1>
<p class="subtitle">${esc(orgName)} — ${esc(auditTitle)} — ${dateStr}</p>

<div class="summary">
  <div class="stat"><div class="stat-value" style="color:#ef4444">${gaps.filter((g) => g.status === 'non_compliant').length}</div><div class="stat-label">Non-Compliant</div></div>
  <div class="stat"><div class="stat-value" style="color:#d97706">${gaps.filter((g) => g.status === 'partially_compliant').length}</div><div class="stat-label">Partially Compliant</div></div>
  <div class="stat"><div class="stat-value">${gaps.reduce((s, g) => s + g.remediationItems.length, 0)}</div><div class="stat-label">Remediation Items</div></div>
  <div class="stat"><div class="stat-value" style="color:#22c55e">${gaps.reduce((s, g) => s + g.remediationItems.filter((r) => r.status === 'resolved').length, 0)}</div><div class="stat-label">Resolved</div></div>
</div>

<table>
  <thead><tr><th>Section</th><th>Control</th><th>Title</th><th>Risk</th><th>Status</th><th>Remediation Action</th><th>Assigned To</th><th>Target</th><th>Rem. Status</th></tr></thead>
  <tbody>${rows || '<tr><td colspan="9" style="text-align:center;color:#6b7280;">No compliance gaps found</td></tr>'}</tbody>
</table>
</body></html>`;
}
