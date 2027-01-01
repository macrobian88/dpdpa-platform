import { Op } from 'sequelize';
import { withTenantTransaction } from './tenantContext.js';
import Audit from '../models/Audit.js';
import AuditResponse from '../models/AuditResponse.js';
import AuditSignoff from '../models/AuditSignoff.js';
import AuditEvidence from '../models/AuditEvidence.js';
import AuditResponseAnswer from '../models/AuditResponseAnswer.js';
import AuditAssignee from '../models/AuditAssignee.js';
import Organization from '../models/Organization.js';
import Framework from '../models/Framework.js';
import FrameworkSection from '../models/FrameworkSection.js';
import FrameworkControl from '../models/FrameworkControl.js';
import ControlQuestion from '../models/ControlQuestion.js';
import Query from '../models/Query.js';
import User from '../models/User.js';

/**
 * Collects all data needed for an audit report.
 * @param {string} auditId
 * @param {string} tenantId
 * @returns {Promise<object>}
 */
export async function collectReportData(auditId, tenantId) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const audit = await Audit.findByPk(auditId, {
      include: [
        { model: Organization, as: 'organization', attributes: ['name', 'primaryContactName', 'primaryContactEmail', 'isSdf'] },
        { model: Framework, as: 'framework', attributes: ['name', 'version'] },
        { model: User, as: 'creator', attributes: ['name', 'email'] },
      ],
      transaction,
    });

    if (!audit) throw new Error('Audit not found');

    const assignees = await AuditAssignee.findAll({
      where: { auditId, tenantId },
      include: [{ model: User, as: 'user', attributes: ['name', 'email'] }],
      transaction,
    });

    const responses = await AuditResponse.findAll({
      where: { auditId, tenantId },
      include: [
        {
          model: FrameworkControl, as: 'control',
          attributes: ['id', 'controlRef', 'title', 'riskWeight', 'sectionId'],
          include: [{ model: FrameworkSection, as: 'section', attributes: ['id', 'title', 'displayOrder'] }],
        },
        { model: AuditEvidence, as: 'evidence', attributes: ['fileName', 'createdAt'] },
        {
          model: AuditResponseAnswer, as: 'answers',
          include: [{ model: ControlQuestion, as: 'question', attributes: ['questionText'] }],
        },
        { model: User, as: 'responder', attributes: ['name'] },
        { model: User, as: 'reviewer', attributes: ['name'] },
      ],
      transaction,
    });

    const signoffs = await AuditSignoff.findAll({
      where: { auditId, tenantId },
      include: [{ model: User, as: 'user', attributes: ['name', 'email'] }],
      transaction,
    });

    const queries = await Query.findAll({
      where: { auditId, tenantId },
      attributes: ['id', 'queryRef', 'subject', 'status', 'priority', 'escalationLevel', 'createdAt', 'closedAt'],
      transaction,
    });

    return { audit: audit.toJSON(), assignees, responses, signoffs, queries };
  });
}

/**
 * Compute weighted compliance score.
 * @param {Array} responses
 * @returns {number}
 */
function computeScore(responses) {
  let compliant = 0, total = 0;
  for (const r of responses) {
    if (r.status === 'not_applicable') continue;
    const w = r.control?.riskWeight || 5;
    total += w;
    if (r.status === 'compliant') compliant += w;
    else if (r.status === 'partially_compliant') compliant += w * 0.5;
  }
  return total ? Math.round((compliant / total) * 10000) / 100 : 0;
}

/**
 * Compute per-section scores.
 * @param {Array} responses
 * @returns {Array<{section: string, score: number, total: number, compliant: number}>}
 */
function sectionScores(responses) {
  const map = {};
  for (const r of responses) {
    if (r.status === 'not_applicable' || !r.control?.section) continue;
    const s = r.control.section;
    const key = s.id || s.title;
    if (!map[key]) map[key] = { section: s.title, order: s.displayOrder, compliant: 0, total: 0, controls: 0 };
    const w = r.control.riskWeight || 5;
    map[key].total += w;
    map[key].controls++;
    if (r.status === 'compliant') map[key].compliant += w;
    else if (r.status === 'partially_compliant') map[key].compliant += w * 0.5;
  }
  return Object.values(map)
    .sort((a, b) => a.order - b.order)
    .map((s) => ({ ...s, score: s.total ? Math.round((s.compliant / s.total) * 10000) / 100 : 0 }));
}

const STATUS_COLORS = {
  compliant: '#16a34a', partially_compliant: '#d97706', non_compliant: '#dc2626',
  not_started: '#9ca3af', in_progress: '#3b82f6', not_applicable: '#6b7280',
};

/**
 * Generates an HTML string for the audit report.
 * @param {object} data - From collectReportData
 * @param {'full'|'executive'} type
 * @returns {string}
 */
export function generateReportHtml(data, type) {
  const { audit, assignees, responses, signoffs, queries } = data;
  const overall = computeScore(responses);
  const sections = sectionScores(responses);
  const orgName = audit.organization?.name || 'Unknown Organization';
  const fwName = `${audit.framework?.name || 'Framework'} ${audit.framework?.version || ''}`.trim();
  const assessorNames = assignees.map((a) => a.user?.name || a.user?.email).join(', ');
  const generatedDate = new Date().toLocaleDateString('en-IN', { year: 'numeric', month: 'long', day: 'numeric' });

  const nonCompliant = responses
    .filter((r) => r.status === 'non_compliant')
    .sort((a, b) => (b.control?.riskWeight || 0) - (a.control?.riskWeight || 0))
    .slice(0, 5);

  const totalQueries = queries.length;
  const openQueries = queries.filter((q) => q.status === 'open' || q.status === 'escalated').length;
  const closedQueries = queries.filter((q) => q.status === 'closed').length;
  const escalations = queries.filter((q) => q.escalationLevel > 0).length;

  const allEvidence = [];
  for (const r of responses) {
    for (const e of (r.evidence || [])) {
      allEvidence.push({ control: r.control?.controlRef, fileName: e.fileName, uploadedAt: e.createdAt });
    }
  }

  let sectionDetailsHtml = '';
  if (type === 'full') {
    const grouped = {};
    for (const r of responses) {
      const sTitle = r.control?.section?.title || 'Uncategorized';
      if (!grouped[sTitle]) grouped[sTitle] = [];
      grouped[sTitle].push(r);
    }

    for (const [secTitle, secResponses] of Object.entries(grouped)) {
      sectionDetailsHtml += `<h2 style="margin-top:30px;border-bottom:2px solid #3b82f6;padding-bottom:6px;">${secTitle}</h2>`;
      for (const r of secResponses) {
        const statusColor = STATUS_COLORS[r.status] || '#6b7280';
        sectionDetailsHtml += `
          <div style="margin:12px 0;padding:12px;border:1px solid #e5e7eb;border-radius:6px;page-break-inside:avoid;">
            <div style="display:flex;justify-content:space-between;align-items:center;">
              <strong>${r.control?.controlRef} — ${r.control?.title}</strong>
              <span style="background:${statusColor};color:#fff;padding:2px 10px;border-radius:12px;font-size:12px;">${r.status.replace('_', ' ')}</span>
            </div>
            ${r.notes ? `<p style="margin:8px 0;color:#4b5563;font-size:13px;">${escapeHtml(r.notes)}</p>` : ''}
            ${r.evidence?.length ? `<p style="font-size:12px;color:#6b7280;">Evidence: ${r.evidence.map((e) => escapeHtml(e.fileName)).join(', ')}</p>` : ''}
            ${r.answers?.length ? r.answers.map((a) => `
              <div style="margin:4px 0 0 12px;font-size:12px;">
                <em style="color:#6b7280;">${escapeHtml(a.question?.questionText || 'Q')}</em>
                <span style="color:#374151;"> — ${escapeHtml(a.answerText || JSON.stringify(a.answerJson || ''))}</span>
              </div>
            `).join('') : ''}
          </div>`;
      }
    }
  }

  const sectionBarChart = sections.map((s) => `
    <div style="display:flex;align-items:center;gap:8px;margin:6px 0;">
      <span style="width:200px;font-size:12px;text-align:right;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(s.section)}</span>
      <div style="flex:1;height:20px;background:#e5e7eb;border-radius:4px;overflow:hidden;">
        <div style="height:100%;width:${s.score}%;background:${s.score > 80 ? '#16a34a' : s.score >= 50 ? '#d97706' : '#dc2626'};border-radius:4px;"></div>
      </div>
      <span style="width:48px;font-size:12px;font-weight:600;">${s.score}%</span>
    </div>
  `).join('');

  const signoffHtml = signoffs.length ? signoffs.map((s) => `
    <tr>
      <td style="padding:8px;border:1px solid #e5e7eb;">${escapeHtml(s.user?.name || s.user?.email || '')}</td>
      <td style="padding:8px;border:1px solid #e5e7eb;">${s.role}</td>
      <td style="padding:8px;border:1px solid #e5e7eb;">${s.signedAt ? new Date(s.signedAt).toLocaleString() : 'Pending'}</td>
      <td style="padding:8px;border:1px solid #e5e7eb;">${s.ipAddress || '—'}</td>
    </tr>
  `).join('') : '<tr><td colspan="4" style="padding:8px;text-align:center;color:#9ca3af;">No sign-offs recorded</td></tr>';

  return `<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>
  body { font-family: 'Segoe UI', system-ui, sans-serif; color: #1f2937; margin: 0; padding: 0; }
  .cover { height: 100vh; display: flex; flex-direction: column; justify-content: center; align-items: center; text-align: center; background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%); color: white; page-break-after: always; }
  .cover h1 { font-size: 36px; margin: 0 0 8px; }
  .cover h2 { font-size: 20px; font-weight: 400; margin: 4px 0; opacity: 0.9; }
  .cover .meta { margin-top: 40px; font-size: 14px; opacity: 0.8; }
  .page { padding: 40px; max-width: 900px; margin: 0 auto; }
  h1 { color: #1e40af; font-size: 24px; }
  h2 { color: #1e40af; font-size: 18px; margin-top: 24px; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 13px; }
  th { background: #f3f4f6; padding: 8px; text-align: left; border: 1px solid #e5e7eb; font-weight: 600; }
  td { padding: 8px; border: 1px solid #e5e7eb; }
  .score-big { font-size: 48px; font-weight: 700; color: ${overall > 80 ? '#16a34a' : overall >= 50 ? '#d97706' : '#dc2626'}; }
  .badge { display: inline-block; padding: 2px 10px; border-radius: 12px; font-size: 12px; color: #fff; }
  .footer { text-align: center; font-size: 11px; color: #9ca3af; margin-top: 30px; padding-top: 12px; border-top: 1px solid #e5e7eb; }
</style></head><body>

<div class="cover">
  <h1>${escapeHtml(audit.title)}</h1>
  <h2>${escapeHtml(orgName)}</h2>
  <div class="meta">
    <p>${escapeHtml(fwName)}</p>
    <p>Period: ${audit.auditPeriodStart || '—'} to ${audit.auditPeriodEnd || '—'}</p>
    <p>Assessors: ${escapeHtml(assessorNames || 'None assigned')}</p>
    <p>${type === 'full' ? 'Full Compliance Report' : 'Executive Summary'}</p>
    <p>Generated: ${generatedDate}</p>
  </div>
</div>

<div class="page">
  <h1>Executive Summary</h1>
  <div style="text-align:center;margin:20px 0;">
    <p style="font-size:14px;color:#6b7280;">Overall Weighted Compliance Score</p>
    <p class="score-big">${overall}%</p>
  </div>

  <h2>Section Scores</h2>
  <table>
    <thead><tr><th>Section</th><th>Score</th><th>Controls</th></tr></thead>
    <tbody>
      ${sections.map((s) => `<tr>
        <td>${escapeHtml(s.section)}</td>
        <td style="font-weight:600;color:${s.score > 80 ? '#16a34a' : s.score >= 50 ? '#d97706' : '#dc2626'};">${s.score}%</td>
        <td>${s.controls}</td>
      </tr>`).join('')}
    </tbody>
  </table>

  <h2>Compliance Score by Section</h2>
  <div style="margin:16px 0;">${sectionBarChart}</div>

  ${nonCompliant.length ? `
  <h2>Top Non-Compliant Controls</h2>
  <table>
    <thead><tr><th>Control</th><th>Title</th><th>Risk Weight</th></tr></thead>
    <tbody>
      ${nonCompliant.map((r) => `<tr>
        <td>${escapeHtml(r.control?.controlRef || '')}</td>
        <td>${escapeHtml(r.control?.title || '')}</td>
        <td>${r.control?.riskWeight || 5}</td>
      </tr>`).join('')}
    </tbody>
  </table>` : ''}

  ${type === 'full' ? `
  <div style="page-break-before:always;"></div>
  <h1>Section Details</h1>
  ${sectionDetailsHtml}

  <div style="page-break-before:always;"></div>
  <h1>Query Summary</h1>
  <table>
    <thead><tr><th>Metric</th><th>Count</th></tr></thead>
    <tbody>
      <tr><td>Total Queries</td><td>${totalQueries}</td></tr>
      <tr><td>Open</td><td>${openQueries}</td></tr>
      <tr><td>Closed</td><td>${closedQueries}</td></tr>
      <tr><td>Escalations</td><td>${escalations}</td></tr>
    </tbody>
  </table>` : ''}

  <div style="page-break-before:always;"></div>
  <h1>Sign-Off</h1>
  <table>
    <thead><tr><th>Name</th><th>Role</th><th>Signed At</th><th>IP Address</th></tr></thead>
    <tbody>${signoffHtml}</tbody>
  </table>

  <div style="page-break-before:always;"></div>
  <h1>Appendix: Evidence Index</h1>
  ${allEvidence.length ? `
  <table>
    <thead><tr><th>Control</th><th>File Name</th><th>Uploaded</th></tr></thead>
    <tbody>
      ${allEvidence.map((e) => `<tr>
        <td>${escapeHtml(e.control || '')}</td>
        <td>${escapeHtml(e.fileName)}</td>
        <td>${e.uploadedAt ? new Date(e.uploadedAt).toLocaleDateString() : '—'}</td>
      </tr>`).join('')}
    </tbody>
  </table>` : '<p style="color:#9ca3af;">No evidence files uploaded.</p>'}

  <div class="footer">
    <p>DPDPA Compliance Platform &mdash; ${escapeHtml(orgName)} &mdash; Generated ${generatedDate}</p>
    <p>This report is confidential and intended for authorized recipients only.</p>
  </div>
</div>

</body></html>`;
}

function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
