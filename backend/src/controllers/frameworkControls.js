import FrameworkSection from '../models/FrameworkSection.js';
import FrameworkControl from '../models/FrameworkControl.js';
import ControlQuestion from '../models/ControlQuestion.js';
import Framework from '../models/Framework.js';

/**
 * @param {string} sectionId
 * @param {import('express').Response} res
 * @returns {Promise<{section: object, framework: object}|null>}
 */
async function guardSectionDraft(sectionId, res) {
  const section = await FrameworkSection.findByPk(sectionId, {
    include: [{ model: Framework, as: 'framework' }],
  });
  if (!section) {
    res.status(404).json({ error: 'Section not found', code: 'SECTION_NOT_FOUND' });
    return null;
  }
  if (section.framework.status === 'published') {
    res.status(409).json({
      error: 'Cannot edit controls of a published framework. Clone it first.',
      code: 'FRAMEWORK_PUBLISHED',
    });
    return null;
  }
  return { section, framework: section.framework };
}

/**
 * POST /api/sections/:sectionId/controls
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function createControlHandler(req, res) {
  const ctx = await guardSectionDraft(req.params.sectionId, res);
  if (!ctx) return;

  const control = await FrameworkControl.create({
    sectionId: ctx.section.id,
    controlRef: req.body.controlRef,
    title: req.body.title,
    description: req.body.description,
    guidance: req.body.guidance,
    legalReference: req.body.legalReference,
    isSdfOnly: req.body.isSdfOnly ?? false,
    responseType: req.body.responseType ?? 'simple_status',
    riskWeight: req.body.riskWeight ?? 5,
    displayOrder: req.body.displayOrder ?? 0,
  });

  return res.status(201).json({ data: control });
}

/**
 * GET /api/sections/:sectionId/controls
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function listControlsHandler(req, res) {
  const controls = await FrameworkControl.findAll({
    where: { sectionId: req.params.sectionId },
    order: [['displayOrder', 'ASC']],
    include: [{ model: ControlQuestion, as: 'questions', order: [['displayOrder', 'ASC']] }],
  });

  return res.json({ data: controls });
}

/**
 * GET /api/sections/:sectionId/controls/:controlId
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function getControlHandler(req, res) {
  const control = await FrameworkControl.findOne({
    where: { id: req.params.controlId, sectionId: req.params.sectionId },
    include: [{ model: ControlQuestion, as: 'questions', order: [['displayOrder', 'ASC']] }],
  });

  if (!control) {
    return res.status(404).json({ error: 'Control not found', code: 'CONTROL_NOT_FOUND' });
  }

  return res.json({ data: control });
}

/**
 * PATCH /api/sections/:sectionId/controls/:controlId
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function updateControlHandler(req, res) {
  const ctx = await guardSectionDraft(req.params.sectionId, res);
  if (!ctx) return;

  const control = await FrameworkControl.findOne({
    where: { id: req.params.controlId, sectionId: ctx.section.id },
  });

  if (!control) {
    return res.status(404).json({ error: 'Control not found', code: 'CONTROL_NOT_FOUND' });
  }

  const allowed = [
    'controlRef', 'title', 'description', 'guidance', 'legalReference',
    'isSdfOnly', 'responseType', 'riskWeight', 'displayOrder',
  ];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  await control.update(updates);
  return res.json({ data: control });
}

/**
 * DELETE /api/sections/:sectionId/controls/:controlId
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function deleteControlHandler(req, res) {
  const ctx = await guardSectionDraft(req.params.sectionId, res);
  if (!ctx) return;

  const deleted = await FrameworkControl.destroy({
    where: { id: req.params.controlId, sectionId: ctx.section.id },
  });

  if (!deleted) {
    return res.status(404).json({ error: 'Control not found', code: 'CONTROL_NOT_FOUND' });
  }

  return res.status(204).end();
}

/**
 * PATCH /api/controls/:controlId/move
 * Moves a control to a different section (within the same framework).
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function moveControlHandler(req, res) {
  const control = await FrameworkControl.findByPk(req.params.controlId, {
    include: [{ model: FrameworkSection, as: 'section', include: [{ model: Framework, as: 'framework' }] }],
  });

  if (!control) {
    return res.status(404).json({ error: 'Control not found', code: 'CONTROL_NOT_FOUND' });
  }

  if (control.section.framework.status === 'published') {
    return res.status(409).json({
      error: 'Cannot move controls in a published framework. Clone it first.',
      code: 'FRAMEWORK_PUBLISHED',
    });
  }

  const targetSection = await FrameworkSection.findByPk(req.body.targetSectionId);
  if (!targetSection || targetSection.frameworkId !== control.section.frameworkId) {
    return res.status(400).json({
      error: 'Target section must belong to the same framework',
      code: 'INVALID_TARGET_SECTION',
    });
  }

  await control.update({
    sectionId: targetSection.id,
    displayOrder: req.body.displayOrder ?? control.displayOrder,
  });

  return res.json({ data: control });
}
