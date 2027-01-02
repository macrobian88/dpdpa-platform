import {
  getBranding,
  updateBranding,
  uploadBrandingAsset,
  getBrandingAssetUrl,
} from '../services/branding.js';
import { renderEmailPreview, AVAILABLE_TEMPLATES } from '../services/emailTemplate.js';

/**
 * GET /api/organizations/:orgId/branding
 */
export async function getBrandingHandler(req, res) {
  const branding = await getBranding(req.tenantId);

  const result = { ...branding };
  if (result.logoUrl) {
    result.logoPresignedUrl = await getBrandingAssetUrl(result.logoUrl);
  }
  if (result.faviconUrl) {
    result.faviconPresignedUrl = await getBrandingAssetUrl(result.faviconUrl);
  }

  res.json({ data: result });
}

/**
 * PATCH /api/organizations/:orgId/branding
 */
export async function updateBrandingHandler(req, res) {
  const updates = {};
  if (req.body.primary_color !== undefined) updates.primaryColor = req.body.primary_color;
  if (req.body.secondary_color !== undefined) updates.secondaryColor = req.body.secondary_color;
  if (req.body.display_name !== undefined) updates.displayName = req.body.display_name || null;
  if (req.body.email_header_text !== undefined) updates.emailHeaderText = req.body.email_header_text || null;
  if (req.body.email_footer_text !== undefined) updates.emailFooterText = req.body.email_footer_text || null;

  const branding = await updateBranding(req.tenantId, updates);
  res.json({ data: branding });
}

/**
 * POST /api/organizations/:orgId/branding/logo
 */
export async function uploadLogoHandler(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const key = await uploadBrandingAsset(req.tenantId, 'logo', req.file);
  await updateBranding(req.tenantId, { logoUrl: key });
  const presignedUrl = await getBrandingAssetUrl(key);

  res.json({ data: { logoUrl: key, presignedUrl } });
}

/**
 * POST /api/organizations/:orgId/branding/favicon
 */
export async function uploadFaviconHandler(req, res) {
  if (!req.file) {
    return res.status(400).json({ error: 'No file uploaded' });
  }

  const key = await uploadBrandingAsset(req.tenantId, 'favicon', req.file);
  await updateBranding(req.tenantId, { faviconUrl: key });
  const presignedUrl = await getBrandingAssetUrl(key);

  res.json({ data: { faviconUrl: key, presignedUrl } });
}

/**
 * GET /api/organizations/:orgId/branding/email-preview?template=otp
 */
export async function emailPreviewHandler(req, res) {
  const { template } = req.query;

  if (!template || !AVAILABLE_TEMPLATES.includes(template)) {
    return res.status(400).json({
      error: `Invalid template. Available: ${AVAILABLE_TEMPLATES.join(', ')}`,
    });
  }

  const html = await renderEmailPreview(template, req.tenantId);
  res.type('html').send(html);
}
