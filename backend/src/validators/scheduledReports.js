import Joi from 'joi';

export const createScheduledReportSchema = Joi.object({
  name: Joi.string().max(255).required(),
  report_type: Joi.string().valid('dashboard_summary', 'audit_status', 'overdue_queries').required(),
  frequency: Joi.string().valid('weekly', 'monthly').required(),
  day_of_week: Joi.number().integer().min(0).max(6).allow(null).optional(),
  day_of_month: Joi.number().integer().min(1).max(28).allow(null).optional(),
  recipients: Joi.array().items(Joi.string().email({ tlds: { allow: false } })).min(1).max(50).required(),
  filters: Joi.object({
    org_ids: Joi.array().items(Joi.string().uuid()).optional(),
    framework_ids: Joi.array().items(Joi.string().uuid()).optional(),
  }).optional().default({}),
  is_active: Joi.boolean().optional().default(true),
});

export const updateScheduledReportSchema = Joi.object({
  name: Joi.string().max(255).optional(),
  report_type: Joi.string().valid('dashboard_summary', 'audit_status', 'overdue_queries').optional(),
  frequency: Joi.string().valid('weekly', 'monthly').optional(),
  day_of_week: Joi.number().integer().min(0).max(6).allow(null).optional(),
  day_of_month: Joi.number().integer().min(1).max(28).allow(null).optional(),
  recipients: Joi.array().items(Joi.string().email({ tlds: { allow: false } })).min(1).max(50).optional(),
  filters: Joi.object({
    org_ids: Joi.array().items(Joi.string().uuid()).optional(),
    framework_ids: Joi.array().items(Joi.string().uuid()).optional(),
  }).optional(),
  is_active: Joi.boolean().optional(),
}).min(1);
