import Joi from 'joi';

/** Validates :orgId for export initiation */
export const initiateExportSchema = Joi.object({
  orgId: Joi.string().uuid().required(),
});

/** Validates :orgId + :exportId for status/download */
export const exportParamsSchema = Joi.object({
  orgId: Joi.string().uuid().required(),
  exportId: Joi.string().uuid().required(),
});
