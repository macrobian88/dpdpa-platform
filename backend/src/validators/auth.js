import Joi from 'joi';

/** @type {import('joi').ObjectSchema} */
export const requestOtpSchema = Joi.object({
  email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim(),
  phone: Joi.string().pattern(/^\+?[1-9]\d{6,14}$/).trim(),
}).or('email', 'phone');

/** @type {import('joi').ObjectSchema} */
export const verifyOtpSchema = Joi.object({
  email: Joi.string().email({ tlds: { allow: false } }).lowercase().trim(),
  phone: Joi.string().pattern(/^\+?[1-9]\d{6,14}$/).trim(),
  otp: Joi.string().length(6).pattern(/^\d+$/).required(),
}).or('email', 'phone');
