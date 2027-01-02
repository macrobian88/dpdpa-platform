import Joi from 'joi';

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/organizations
 * @type {Joi.ObjectSchema}
 */
export const createOrgSchema = Joi.object({
  name: Joi.string().max(255).required(),
  parentOrgId: Joi.string().pattern(UUID_PATTERN).allow(null),
  industry: Joi.string().max(255).allow(null, ''),
  size: Joi.string().valid('micro', 'small', 'medium', 'large', 'enterprise').allow(null),
  cin: Joi.string().max(21).allow(null, ''),
  gstin: Joi.string().max(15).allow(null, ''),
  primaryContactName: Joi.string().max(255).allow(null, ''),
  primaryContactEmail: Joi.string().email({ tlds: { allow: false } }).max(255).allow(null, ''),
  primaryContactPhone: Joi.string().max(20).allow(null, ''),
  addressLine1: Joi.string().max(255).allow(null, ''),
  addressLine2: Joi.string().max(255).allow(null, ''),
  city: Joi.string().max(100).allow(null, ''),
  state: Joi.string().max(100).allow(null, ''),
  pincode: Joi.string().max(10).allow(null, ''),
});

/**
 * PATCH /api/organizations/:id
 * @type {Joi.ObjectSchema}
 */
export const updateOrgSchema = Joi.object({
  name: Joi.string().max(255),
  industry: Joi.string().max(255).allow(null, ''),
  size: Joi.string().valid('micro', 'small', 'medium', 'large', 'enterprise').allow(null),
  cin: Joi.string().max(21).allow(null, ''),
  gstin: Joi.string().max(15).allow(null, ''),
  primaryContactName: Joi.string().max(255).allow(null, ''),
  primaryContactEmail: Joi.string().email({ tlds: { allow: false } }).max(255).allow(null, ''),
  primaryContactPhone: Joi.string().max(20).allow(null, ''),
  addressLine1: Joi.string().max(255).allow(null, ''),
  addressLine2: Joi.string().max(255).allow(null, ''),
  city: Joi.string().max(100).allow(null, ''),
  state: Joi.string().max(100).allow(null, ''),
  pincode: Joi.string().max(10).allow(null, ''),
}).min(1);

/**
 * PATCH /api/organizations/:id/sdf
 * @type {Joi.ObjectSchema}
 */
export const toggleSdfSchema = Joi.object({
  isSdf: Joi.boolean().required(),
  sdfEffectiveDate: Joi.date().iso().allow(null),
});

/**
 * PATCH /api/organizations/:id/suspend
 * @type {Joi.ObjectSchema}
 */
export const suspendOrgSchema = Joi.object({
  reason: Joi.string().max(1000).required(),
});

/**
 * GET /api/organizations query params
 * @type {Joi.ObjectSchema}
 */
export const listOrgsQuerySchema = Joi.object({
  parent_id: Joi.string().pattern(UUID_PATTERN),
  industry: Joi.string().max(255),
  is_sdf: Joi.string().valid('true', 'false'),
  status: Joi.string().valid('active', 'suspended', 'inactive', 'deleted'),
  include_deleted: Joi.string().valid('true', 'false'),
  search: Joi.string().max(255),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(200).default(20),
});
