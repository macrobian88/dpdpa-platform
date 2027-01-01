import Joi from 'joi';

/** POST /api/audits/:auditId/queries — create query */
export const createQuerySchema = Joi.object({
  subject: Joi.string().max(255).required(),
  description: Joi.string().required(),
  priority: Joi.string().valid('high', 'medium', 'low').required(),
  controlId: Joi.string().uuid().allow(null),
});

/** POST /api/queries/:id/messages — add message */
export const addMessageSchema = Joi.object({
  message: Joi.string().required(),
});
