import Joi from 'joi';

/** POST /api/organizations/:orgId/audit-schedules */
export const createScheduleSchema = Joi.object({
  frameworkId: Joi.string().uuid().required(),
  frequency: Joi.string().valid('quarterly', 'semi_annual', 'annual').required(),
  titleTemplate: Joi.string().max(500).required(),
  assigneeUserIds: Joi.array().items(Joi.string().uuid()).default([]),
  nextDueDate: Joi.date().iso().required(),
});

/** PATCH /api/audit-schedules/:id */
export const updateScheduleSchema = Joi.object({
  frequency: Joi.string().valid('quarterly', 'semi_annual', 'annual'),
  titleTemplate: Joi.string().max(500),
  assigneeUserIds: Joi.array().items(Joi.string().uuid()),
  isActive: Joi.boolean(),
  nextDueDate: Joi.date().iso(),
}).min(1);
