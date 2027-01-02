import Joi from 'joi';

/** @type {import('joi').ObjectSchema} */
export const inviteOrgUserSchema = Joi.object({
  name: Joi.string().max(255).trim().allow('', null),
  email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim().required(),
  phone: Joi.string().pattern(/^\+?[1-9]\d{6,14}$/).trim().allow('', null),
  role: Joi.string().valid('org_executive_rw', 'org_executive_ro').required(),
});

/** @type {import('joi').ObjectSchema} */
export const updateOrgUserRoleSchema = Joi.object({
  role: Joi.string().valid('org_executive_rw', 'org_executive_ro').required(),
});

/** @type {import('joi').ObjectSchema} */
export const listOrgUsersQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(200).default(20),
  search: Joi.string().max(255).trim().allow(''),
});
