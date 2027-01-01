import Framework from '../models/Framework.js';
import FrameworkSection from '../models/FrameworkSection.js';

/**
 * Guards against editing published frameworks.
 * @param {string} frameworkId
 * @param {import('express').Response} res
 * @returns {Promise<import('../models/Framework.js').default|null>}
 */
async function guardDraft(frameworkId, res) {
  const fw = await Framework.findByPk(frameworkId);
  if (!fw) {
    res.status(404).json({ error: 'Framework not found', code: 'FRAMEWORK_NOT_FOUND' });
    return null;
  }
  if (fw.status === 'published') {
    res.status(409).json({
      error: 'Cannot edit a published framework. Clone it first.',
      code: 'FRAMEWORK_PUBLISHED',
    });
    return null;
  }
  return fw;
}

/**
 * POST /api/frameworks/:id/sections
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function createSectionHandler(req, res) {
  const fw = await guardDraft(req.params.id, res);
  if (!fw) return;

  const section = await FrameworkSection.create({
    frameworkId: fw.id,
    title: req.body.title,
    description: req.body.description,
    displayOrder: req.body.displayOrder ?? 0,
    isSdfOnly: req.body.isSdfOnly ?? false,
  });

  return res.status(201).json({ data: section });
}

/**
 * GET /api/frameworks/:id/sections
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function listSectionsHandler(req, res) {
  const sections = await FrameworkSection.findAll({
    where: { frameworkId: req.params.id },
    order: [['displayOrder', 'ASC']],
  });

  return res.json({ data: sections });
}

/**
 * GET /api/frameworks/:id/sections/:sectionId
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function getSectionHandler(req, res) {
  const section = await FrameworkSection.findOne({
    where: { id: req.params.sectionId, frameworkId: req.params.id },
  });

  if (!section) {
    return res.status(404).json({ error: 'Section not found', code: 'SECTION_NOT_FOUND' });
  }

  return res.json({ data: section });
}

/**
 * PATCH /api/frameworks/:id/sections/:sectionId
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function updateSectionHandler(req, res) {
  const fw = await guardDraft(req.params.id, res);
  if (!fw) return;

  const section = await FrameworkSection.findOne({
    where: { id: req.params.sectionId, frameworkId: fw.id },
  });

  if (!section) {
    return res.status(404).json({ error: 'Section not found', code: 'SECTION_NOT_FOUND' });
  }

  const allowed = ['title', 'description', 'displayOrder', 'isSdfOnly'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  await section.update(updates);
  return res.json({ data: section });
}

/**
 * DELETE /api/frameworks/:id/sections/:sectionId
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function deleteSectionHandler(req, res) {
  const fw = await guardDraft(req.params.id, res);
  if (!fw) return;

  const deleted = await FrameworkSection.destroy({
    where: { id: req.params.sectionId, frameworkId: fw.id },
  });

  if (!deleted) {
    return res.status(404).json({ error: 'Section not found', code: 'SECTION_NOT_FOUND' });
  }

  return res.status(204).end();
}
