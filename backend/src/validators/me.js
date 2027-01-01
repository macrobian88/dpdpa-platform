import Joi from 'joi';

/** @type {import('joi').ObjectSchema} */
export const updateProfileSchema = Joi.object({
  name: Joi.string().max(255).trim().allow('', null),
  phone: Joi.string().pattern(/^\+?[1-9]\d{6,14}$/).trim().allow('', null),
}).min(1);
