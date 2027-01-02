import Joi from 'joi';

/**
 * POST /api/organizations/:parentId/sub-orgs
 * @type {Joi.ObjectSchema}
 */
export const createSubOrgSchema = Joi.object({
  name: Joi.string().max(255).required(),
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
 * GET /api/organizations/:parentId/sub-orgs query
 * @type {Joi.ObjectSchema}
 */
export const listSubOrgsQuerySchema = Joi.object({
  depth: Joi.number().integer().min(0).max(3).default(1),
  status: Joi.string().valid('active', 'suspended', 'inactive'),
  search: Joi.string().max(255),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
});
