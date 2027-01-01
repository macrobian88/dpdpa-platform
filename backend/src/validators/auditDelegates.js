import Joi from 'joi';

/** POST /api/audits/:auditId/delegates */
export const createDelegateSchema = Joi.object({
  userId: Joi.string().uuid().required(),
  sectionIds: Joi.array().items(Joi.string().uuid()).min(1).required(),
});
