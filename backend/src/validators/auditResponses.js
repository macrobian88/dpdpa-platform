import Joi from 'joi';

/** PATCH /api/audits/:auditId/responses/:responseId */
export const updateResponseSchema = Joi.object({
  status: Joi.string().valid('not_started', 'in_progress', 'compliant', 'partially_compliant', 'non_compliant', 'not_applicable'),
  notes: Joi.string().allow('', null).max(10000),
}).min(1);

/** POST /api/audits/:auditId/responses/:responseId/answers */
export const saveAnswersSchema = Joi.object({
  answers: Joi.array().items(
    Joi.object({
      questionId: Joi.string().uuid().required(),
      answerText: Joi.string().allow('', null).max(10000),
      answerJson: Joi.object().allow(null),
    })
  ).min(1).required(),
});
