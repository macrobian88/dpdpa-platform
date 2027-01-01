import Joi from 'joi';

/** POST / PUT — create or update a query template */
export const queryTemplateSchema = Joi.object({
  name: Joi.string().max(255).required(),
  subject: Joi.string().max(255).required(),
  description: Joi.string().required(),
  defaultPriority: Joi.string().valid('high', 'medium', 'low').required(),
  defaultSlaDays: Joi.number().integer().min(1).max(365).required(),
  isActive: Joi.boolean(),
});

/** PUT — update (all fields optional) */
export const queryTemplateUpdateSchema = Joi.object({
  name: Joi.string().max(255),
  subject: Joi.string().max(255),
  description: Joi.string(),
  defaultPriority: Joi.string().valid('high', 'medium', 'low'),
  defaultSlaDays: Joi.number().integer().min(1).max(365),
  isActive: Joi.boolean(),
}).min(1);
