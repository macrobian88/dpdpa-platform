import Joi from 'joi';

/** @type {import('joi').ObjectSchema} */
export const requestOtpSchema = Joi.object({
  email: Joi.string().email().required().lowercase().trim(),
});

/** @type {import('joi').ObjectSchema} */
export const verifyOtpSchema = Joi.object({
  email: Joi.string().email().required().lowercase().trim(),
  otp: Joi.string().length(6).pattern(/^\d+$/).required(),
});
