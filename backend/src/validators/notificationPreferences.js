import Joi from 'joi';

export const updatePreferencesSchema = Joi.object({
  preferences: Joi.array().items(
    Joi.object({
      notificationType: Joi.string().max(50).required(),
      emailEnabled: Joi.boolean(),
      emailFrequency: Joi.string().valid('immediate', 'daily_digest', 'weekly_digest'),
    })
  ).min(1).required(),
});
