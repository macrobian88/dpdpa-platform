import { readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import Handlebars from 'handlebars';
import { getBranding, getBrandingAssetUrl } from './branding.js';
import logger from '../utils/logger.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const TEMPLATE_DIR = join(__dirname, '..', 'templates', 'emails');

const templateCache = new Map();

/**
 * Load and compile a Handlebars template (cached).
 * @param {string} name - Template filename without extension
 * @returns {HandlebarsTemplateDelegate}
 */
function getTemplate(name) {
  if (templateCache.has(name)) return templateCache.get(name);
  const source = readFileSync(join(TEMPLATE_DIR, `${name}.hbs`), 'utf8');
  const compiled = Handlebars.compile(source);
  templateCache.set(name, compiled);
  return compiled;
}

/**
 * Load branding variables for a tenant, including a presigned logo URL.
 * @param {string|null} tenantId
 * @returns {Promise<object>}
 */
async function loadBrandingVars(tenantId) {
  if (!tenantId) {
    return {
      primary_color: '#1E40AF',
      secondary_color: '#1E3A5F',
      logo_url: null,
      display_name: 'DPDPA Platform',
      header_text: null,
      footer_text: null,
    };
  }

  try {
    const b = await getBranding(tenantId);
    const logoUrl = b.logoUrl ? await getBrandingAssetUrl(b.logoUrl) : null;
    return {
      primary_color: b.primaryColor || '#1E40AF',
      secondary_color: b.secondaryColor || '#1E3A5F',
      logo_url: logoUrl,
      display_name: b.displayName || 'DPDPA Platform',
      header_text: b.emailHeaderText || null,
      footer_text: b.emailFooterText || null,
    };
  } catch (err) {
    logger.error('Failed to load tenant branding for email', err);
    return {
      primary_color: '#1E40AF',
      secondary_color: '#1E3A5F',
      logo_url: null,
      display_name: 'DPDPA Platform',
      header_text: null,
      footer_text: null,
    };
  }
}

/**
 * Render a branded email from a named template.
 * @param {string} templateName - e.g. 'otp', 'invitation', 'query-raised'
 * @param {object} data - Template-specific variables
 * @param {string|null} [tenantId] - Tenant ID for branding lookup
 * @returns {Promise<{ html: string, text: string }>}
 */
export async function renderEmail(templateName, data, tenantId = null) {
  const brandingVars = await loadBrandingVars(tenantId);
  const contentTemplate = getTemplate(templateName);
  const layoutTemplate = getTemplate('layout');

  const vars = { ...brandingVars, ...data };
  const body = contentTemplate(vars);
  const html = layoutTemplate({ ...vars, body });

  const text = html
    .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
    .replace(/<[^>]+>/g, '')
    .replace(/&mdash;/g, '—')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

  return { html, text };
}

/**
 * Render an email preview for a given template with sample data.
 * @param {string} templateName
 * @param {string|null} tenantId
 * @returns {Promise<string>} Rendered HTML
 */
export async function renderEmailPreview(templateName, tenantId) {
  const sampleData = {
    otp: { otp: '847291', expiry_minutes: 5, subject: 'Your login verification code' },
    invitation: { org_name: 'Acme Corp', role: 'DPO', inviter_name: 'Jane Doe', login_url: '#', subject: 'You\'re Invited' },
    'query-raised': { audit_title: 'Q3 Compliance Audit', query_subject: 'Missing consent records', query_priority: 'High', sla_due: '15 Jan 2027', query_url: '#', subject: 'New Query Raised' },
    'query-escalated': { query_subject: 'Incomplete data mapping', query_priority: 'Critical', sla_due: '10 Jan 2027', query_url: '#', subject: 'Query SLA Escalation' },
    'audit-status': { audit_title: 'Annual DPDPA Review', new_status: 'In Review', changed_by: 'John Smith', audit_url: '#', subject: 'Audit Status Update' },
    'report-ready': { report_name: 'Q3 Compliance Report', report_type: 'PDF', download_url: '#', expiry_hours: 24, subject: 'Report Ready' },
    digest: { count: 5, plural: true, notifications: [
      { title: 'New query raised', message: 'Missing consent records for Q3', time: '2 hours ago' },
      { title: 'Audit status changed', message: 'Annual review moved to In Review', time: '5 hours ago' },
      { title: 'SLA escalation', message: 'Query #42 has breached SLA', time: '1 day ago' },
    ], notifications_url: '#', subject: 'Notification Digest' },
  };

  const data = sampleData[templateName];
  if (!data) {
    throw new Error(`Unknown template: ${templateName}`);
  }

  const { html } = await renderEmail(templateName, data, tenantId);
  return html;
}

/** List available template names. */
export const AVAILABLE_TEMPLATES = ['otp', 'invitation', 'query-raised', 'query-escalated', 'audit-status', 'report-ready', 'digest'];
