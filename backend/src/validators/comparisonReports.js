import Joi from 'joi';

export const compareAuditsSchema = Joi.object({
  audit_id_1: Joi.string().uuid().required(),
  audit_id_2: Joi.string().uuid().required(),
});

export const compareOrgsSchema = Joi.object({
  framework_id: Joi.string().uuid().required(),
  org_ids: Joi.array().items(Joi.string().uuid()).min(2).max(10).required(),
});
