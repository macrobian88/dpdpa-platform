import Joi from 'joi';

export const createFrameworkSchema = Joi.object({
  name: Joi.string().max(255).required(),
  description: Joi.string().allow('', null),
  type: Joi.string().max(100).allow('', null),
  version: Joi.string().max(50),
  isDefault: Joi.boolean(),
});

export const updateFrameworkSchema = Joi.object({
  name: Joi.string().max(255),
  description: Joi.string().allow('', null),
  type: Joi.string().max(100).allow('', null),
  version: Joi.string().max(50),
  isDefault: Joi.boolean(),
}).min(1);

export const listFrameworksQuerySchema = Joi.object({
  status: Joi.string().valid('draft', 'published', 'archived'),
  type: Joi.string().max(100),
  page: Joi.number().integer().min(1),
  limit: Joi.number().integer().min(1).max(100),
});

export const cloneFrameworkSchema = Joi.object({
  version: Joi.string().max(50),
});

export const createSectionSchema = Joi.object({
  title: Joi.string().max(255).required(),
  description: Joi.string().allow('', null),
  displayOrder: Joi.number().integer().min(0),
  isSdfOnly: Joi.boolean(),
});

export const updateSectionSchema = Joi.object({
  title: Joi.string().max(255),
  description: Joi.string().allow('', null),
  displayOrder: Joi.number().integer().min(0),
  isSdfOnly: Joi.boolean(),
}).min(1);

export const createControlSchema = Joi.object({
  controlRef: Joi.string().max(50).required(),
  title: Joi.string().max(500).required(),
  description: Joi.string().allow('', null),
  guidance: Joi.string().allow('', null),
  legalReference: Joi.string().max(255).allow('', null),
  isSdfOnly: Joi.boolean(),
  responseType: Joi.string().valid('simple_status', 'detailed_questionnaire'),
  riskWeight: Joi.number().integer().min(1).max(10),
  displayOrder: Joi.number().integer().min(0),
});

export const updateControlSchema = Joi.object({
  controlRef: Joi.string().max(50),
  title: Joi.string().max(500),
  description: Joi.string().allow('', null),
  guidance: Joi.string().allow('', null),
  legalReference: Joi.string().max(255).allow('', null),
  isSdfOnly: Joi.boolean(),
  responseType: Joi.string().valid('simple_status', 'detailed_questionnaire'),
  riskWeight: Joi.number().integer().min(1).max(10),
  displayOrder: Joi.number().integer().min(0),
}).min(1);

export const moveControlSchema = Joi.object({
  targetSectionId: Joi.string().uuid().required(),
  displayOrder: Joi.number().integer().min(0),
});

export const createQuestionSchema = Joi.object({
  questionText: Joi.string().required(),
  fieldType: Joi.string().valid('text', 'yes_no', 'file_upload', 'date', 'number', 'multi_choice', 'multi_select'),
  options: Joi.when('fieldType', {
    is: Joi.string().valid('multi_choice', 'multi_select'),
    then: Joi.array().items(Joi.string()).min(1).required(),
    otherwise: Joi.any().valid(null),
  }),
  isRequired: Joi.boolean(),
  displayOrder: Joi.number().integer().min(0),
});

export const updateQuestionSchema = Joi.object({
  questionText: Joi.string(),
  fieldType: Joi.string().valid('text', 'yes_no', 'file_upload', 'date', 'number', 'multi_choice', 'multi_select'),
  options: Joi.alternatives().try(Joi.array().items(Joi.string()), Joi.valid(null)),
  isRequired: Joi.boolean(),
  displayOrder: Joi.number().integer().min(0),
}).min(1);
