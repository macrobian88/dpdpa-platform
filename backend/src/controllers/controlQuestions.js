import FrameworkControl from '../models/FrameworkControl.js';
import FrameworkSection from '../models/FrameworkSection.js';
import Framework from '../models/Framework.js';
import ControlQuestion from '../models/ControlQuestion.js';

/**
 * @param {string} controlId
 * @param {import('express').Response} res
 * @returns {Promise<object|null>}
 */
async function guardControlDraft(controlId, res) {
  const control = await FrameworkControl.findByPk(controlId, {
    include: [{
      model: FrameworkSection, as: 'section',
      include: [{ model: Framework, as: 'framework' }],
    }],
  });
  if (!control) {
    res.status(404).json({ error: 'Control not found', code: 'CONTROL_NOT_FOUND' });
    return null;
  }
  if (control.section.framework.status === 'published') {
    res.status(409).json({
      error: 'Cannot edit questions of a published framework. Clone it first.',
      code: 'FRAMEWORK_PUBLISHED',
    });
    return null;
  }
  return control;
}

/**
 * POST /api/controls/:controlId/questions
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function createQuestionHandler(req, res) {
  const control = await guardControlDraft(req.params.controlId, res);
  if (!control) return;

  const question = await ControlQuestion.create({
    controlId: control.id,
    questionText: req.body.questionText,
    fieldType: req.body.fieldType ?? 'text',
    options: req.body.options ?? null,
    isRequired: req.body.isRequired ?? false,
    displayOrder: req.body.displayOrder ?? 0,
  });

  return res.status(201).json({ data: question });
}

/**
 * GET /api/controls/:controlId/questions
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function listQuestionsHandler(req, res) {
  const questions = await ControlQuestion.findAll({
    where: { controlId: req.params.controlId },
    order: [['displayOrder', 'ASC']],
  });

  return res.json({ data: questions });
}

/**
 * GET /api/controls/:controlId/questions/:questionId
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function getQuestionHandler(req, res) {
  const question = await ControlQuestion.findOne({
    where: { id: req.params.questionId, controlId: req.params.controlId },
  });

  if (!question) {
    return res.status(404).json({ error: 'Question not found', code: 'QUESTION_NOT_FOUND' });
  }

  return res.json({ data: question });
}

/**
 * PATCH /api/controls/:controlId/questions/:questionId
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function updateQuestionHandler(req, res) {
  const control = await guardControlDraft(req.params.controlId, res);
  if (!control) return;

  const question = await ControlQuestion.findOne({
    where: { id: req.params.questionId, controlId: control.id },
  });

  if (!question) {
    return res.status(404).json({ error: 'Question not found', code: 'QUESTION_NOT_FOUND' });
  }

  const allowed = ['questionText', 'fieldType', 'options', 'isRequired', 'displayOrder'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  await question.update(updates);
  return res.json({ data: question });
}

/**
 * DELETE /api/controls/:controlId/questions/:questionId
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function deleteQuestionHandler(req, res) {
  const control = await guardControlDraft(req.params.controlId, res);
  if (!control) return;

  const deleted = await ControlQuestion.destroy({
    where: { id: req.params.questionId, controlId: control.id },
  });

  if (!deleted) {
    return res.status(404).json({ error: 'Question not found', code: 'QUESTION_NOT_FOUND' });
  }

  return res.status(204).end();
}
