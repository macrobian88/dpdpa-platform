import Joi from 'joi';

/** PATCH /api/settings/platform body — update one or more platform defaults. */
export const updatePlatformSettingsSchema = Joi.object({
  settings: Joi.object().pattern(
    Joi.string().max(255),
    Joi.alternatives().try(Joi.string(), Joi.number(), Joi.boolean(), Joi.object(), Joi.array())
  ).min(1).required(),
});

/** PATCH /api/organizations/:orgId/settings body — set tenant overrides. */
export const updateTenantSettingsSchema = Joi.object({
  settings: Joi.object().pattern(
    Joi.string().max(255),
    Joi.alternatives().try(Joi.string(), Joi.number(), Joi.boolean(), Joi.object(), Joi.array())
  ).min(1).required(),
});

/** Route params for org settings. */
export const orgSettingsParamsSchema = Joi.object({
  orgId: Joi.string().uuid().required(),
});

/** Route params for deleting a single tenant override. */
export const deleteTenantSettingParamsSchema = Joi.object({
  orgId: Joi.string().uuid().required(),
  key: Joi.string().max(255).required(),
});
