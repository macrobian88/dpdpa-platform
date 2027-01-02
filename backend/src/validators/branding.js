import Joi from 'joi';

const hexColor = Joi.string().pattern(/^#[0-9A-Fa-f]{6}$/).messages({
  'string.pattern.base': 'Must be a valid hex color (e.g. #1E40AF)',
});

/** PATCH /api/organizations/:orgId/branding */
export const updateBrandingSchema = Joi.object({
  primary_color: hexColor,
  secondary_color: hexColor,
  display_name: Joi.string().max(255).allow(null, ''),
  email_header_text: Joi.string().max(2000).allow(null, ''),
  email_footer_text: Joi.string().max(2000).allow(null, ''),
}).min(1);

/** Route params */
export const brandingParamsSchema = Joi.object({
  orgId: Joi.string().uuid().required(),
});
