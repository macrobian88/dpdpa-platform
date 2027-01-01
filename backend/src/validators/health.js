import Joi from 'joi';

/**
 * Validation schema for health-check query parameters (if extended checks are added).
 */
export const healthQuerySchema = Joi.object({
  verbose: Joi.boolean().default(false),
});
