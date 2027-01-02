import TenantBranding from '../models/TenantBranding.js';
import { withTenantTransaction } from './tenantContext.js';
import { uploadToS3, getPresignedUrl } from '../utils/s3.js';

/**
 * Get branding for a tenant. Returns defaults if none set.
 * @param {string} tenantId
 * @param {object} [transaction]
 * @returns {Promise<object>}
 */
export async function getBranding(tenantId, transaction) {
  const branding = await TenantBranding.findOne({
    where: { tenantId },
    ...(transaction && { transaction }),
  });

  if (!branding) {
    return {
      logoUrl: null,
      faviconUrl: null,
      primaryColor: '#1E40AF',
      secondaryColor: '#1E3A5F',
      displayName: null,
      emailHeaderText: null,
      emailFooterText: null,
    };
  }

  return {
    logoUrl: branding.logoUrl,
    faviconUrl: branding.faviconUrl,
    primaryColor: branding.primaryColor,
    secondaryColor: branding.secondaryColor,
    displayName: branding.displayName,
    emailHeaderText: branding.emailHeaderText,
    emailFooterText: branding.emailFooterText,
  };
}

/**
 * Update branding fields for a tenant (upsert).
 * @param {string} tenantId
 * @param {object} fields
 * @returns {Promise<object>}
 */
export async function updateBranding(tenantId, fields) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const [branding] = await TenantBranding.upsert(
      { tenantId, ...fields },
      { transaction, returning: true },
    );
    return branding;
  });
}

/**
 * Upload a branding asset (logo or favicon) to S3.
 * @param {string} tenantId
 * @param {'logo'|'favicon'} assetType
 * @param {object} file - Multer file object
 * @returns {Promise<string>} The S3 key
 */
export async function uploadBrandingAsset(tenantId, assetType, file) {
  const ext = file.originalname.split('.').pop() || 'png';
  const key = `tenants/${tenantId}/branding/${assetType}.${ext}`;
  await uploadToS3({ key, buffer: file.buffer, contentType: file.mimetype });
  return key;
}

/**
 * Get a presigned URL for a branding asset.
 * @param {string} s3Key
 * @returns {Promise<string>}
 */
export async function getBrandingAssetUrl(s3Key) {
  if (!s3Key) return null;
  return getPresignedUrl(s3Key);
}
