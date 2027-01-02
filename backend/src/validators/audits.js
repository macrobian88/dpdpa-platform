import Joi from 'joi';

export const createAuditSchema = Joi.object({
  frameworkId: Joi.string().uuid().required(),
  title: Joi.string().max(500).required(),
  description: Joi.string().max(5000).allow('', null),
  auditPeriodStart: Joi.date().iso().allow(null),
  auditPeriodEnd: Joi.date().iso().min(Joi.ref('auditPeriodStart')).allow(null),
});

export const updateAuditStatusSchema = Joi.object({
  status: Joi.string().valid('draft', 'in_progress', 'paused', 'under_review', 'completed', 'closed').required(),
});

export const addAssigneeSchema = Joi.object({
  userId: Joi.string().uuid().required(),
  role: Joi.string().valid('lead_assessor', 'assessor').default('assessor'),
});

export const listAuditsSchema = Joi.object({
  orgId: Joi.string().uuid(),
  status: Joi.string().valid('draft', 'in_progress', 'paused', 'under_review', 'completed', 'closed'),
  assessorId: Joi.string().uuid(),
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(200).default(20),
});
