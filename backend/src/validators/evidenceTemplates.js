import Joi from 'joi';

export const createEvidenceTemplateSchema = Joi.object({
  control_id: Joi.string().uuid().allow(null).optional(),
  name: Joi.string().max(255).required(),
  description: Joi.string().allow('', null).optional(),
}).required();

export const updateEvidenceTemplateSchema = Joi.object({
  control_id: Joi.string().uuid().allow(null).optional(),
  name: Joi.string().max(255).optional(),
  description: Joi.string().allow('', null).optional(),
  is_active: Joi.boolean().optional(),
}).min(1).required();
