import Joi from 'joi';

/** @type {import('joi').ObjectSchema} */
export const verifySignoffSchema = Joi.object({
  otp: Joi.string().length(6).pattern(/^\d+$/).required()
    .messages({ 'string.pattern.base': 'OTP must be a 6-digit number' }),
});
