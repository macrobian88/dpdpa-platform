import { randomUUID } from 'node:crypto';
import Framework from '../models/Framework.js';
import FrameworkSection from '../models/FrameworkSection.js';
import FrameworkControl from '../models/FrameworkControl.js';
import ControlQuestion from '../models/ControlQuestion.js';
import { sequelize } from '../config/db.js';
import { PAGINATION } from '../config/constants.js';
import logger from '../utils/logger.js';

/**
 * POST /api/frameworks
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function createFrameworkHandler(req, res) {
  const { name, description, type, version, isDefault } = req.body;

  const framework = await Framework.create({
    name,
    description,
    type,
    version: version || '1.0',
    isDefault: isDefault || false,
    createdBy: req.user.id,
  });

  logger.info(`Framework ${framework.id} created by user ${req.user.id}`);
  return res.status(201).json({ data: framework });
}

/**
 * GET /api/frameworks
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function listFrameworksHandler(req, res) {
  const page = parseInt(req.query.page, 10) || PAGINATION.DEFAULT_PAGE;
  const limit = Math.min(parseInt(req.query.limit, 10) || PAGINATION.DEFAULT_LIMIT, PAGINATION.MAX_LIMIT);
  const offset = (page - 1) * limit;

  const where = {};
  if (req.query.status) where.status = req.query.status;
  if (req.query.type) where.type = req.query.type;

  const { count, rows } = await Framework.findAndCountAll({
    where,
    order: [['createdAt', 'DESC']],
    limit,
    offset,
    include: [{ model: FrameworkSection, as: 'sections', attributes: ['id'] }],
  });

  return res.json({
    data: rows.map((f) => ({
      ...f.toJSON(),
      sectionCount: f.sections?.length ?? 0,
      sections: undefined,
    })),
    meta: {
      total: count,
      page,
      limit,
      totalPages: Math.ceil(count / limit),
    },
  });
}

/**
 * GET /api/frameworks/:id
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function getFrameworkHandler(req, res) {
  const framework = await Framework.findByPk(req.params.id, {
    include: [{
      model: FrameworkSection,
      as: 'sections',
      order: [['displayOrder', 'ASC']],
      include: [{
        model: FrameworkControl,
        as: 'controls',
        order: [['displayOrder', 'ASC']],
        include: [{
          model: ControlQuestion,
          as: 'questions',
          order: [['displayOrder', 'ASC']],
        }],
      }],
    }],
    order: [
      [{ model: FrameworkSection, as: 'sections' }, 'displayOrder', 'ASC'],
      [{ model: FrameworkSection, as: 'sections' }, { model: FrameworkControl, as: 'controls' }, 'displayOrder', 'ASC'],
      [{ model: FrameworkSection, as: 'sections' }, { model: FrameworkControl, as: 'controls' }, { model: ControlQuestion, as: 'questions' }, 'displayOrder', 'ASC'],
    ],
  });

  if (!framework) {
    return res.status(404).json({
      error: 'Framework not found',
      code: 'FRAMEWORK_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  return res.json({ data: framework });
}

/**
 * PATCH /api/frameworks/:id
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function updateFrameworkHandler(req, res) {
  const framework = await Framework.findByPk(req.params.id);
  if (!framework) {
    return res.status(404).json({
      error: 'Framework not found',
      code: 'FRAMEWORK_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  if (framework.status === 'published') {
    return res.status(409).json({
      error: 'Cannot edit a published framework. Clone it to create a new version.',
      code: 'FRAMEWORK_PUBLISHED',
      correlationId: req.correlationId,
    });
  }

  const allowed = ['name', 'description', 'type', 'version', 'isDefault'];
  const updates = {};
  for (const key of allowed) {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  }

  await framework.update(updates);
  return res.json({ data: framework });
}

/**
 * POST /api/frameworks/:id/clone
 * Deep clones a framework with all sections, controls, and questions.
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function cloneFrameworkHandler(req, res) {
  const source = await Framework.findByPk(req.params.id, {
    include: [{
      model: FrameworkSection,
      as: 'sections',
      include: [{
        model: FrameworkControl,
        as: 'controls',
        include: [{ model: ControlQuestion, as: 'questions' }],
      }],
    }],
  });

  if (!source) {
    return res.status(404).json({
      error: 'Framework not found',
      code: 'FRAMEWORK_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  const newVersion = req.body.version || incrementVersion(source.version);

  const clone = await sequelize.transaction(async (transaction) => {
    const newFramework = await Framework.create({
      name: source.name,
      description: source.description,
      type: source.type,
      version: newVersion,
      status: 'draft',
      isDefault: false,
      createdBy: req.user.id,
    }, { transaction });

    for (const section of source.sections || []) {
      const newSection = await FrameworkSection.create({
        frameworkId: newFramework.id,
        title: section.title,
        description: section.description,
        displayOrder: section.displayOrder,
        isSdfOnly: section.isSdfOnly,
      }, { transaction });

      for (const control of section.controls || []) {
        const newControl = await FrameworkControl.create({
          sectionId: newSection.id,
          controlRef: control.controlRef,
          title: control.title,
          description: control.description,
          guidance: control.guidance,
          legalReference: control.legalReference,
          isSdfOnly: control.isSdfOnly,
          responseType: control.responseType,
          riskWeight: control.riskWeight,
          displayOrder: control.displayOrder,
        }, { transaction });

        for (const question of control.questions || []) {
          await ControlQuestion.create({
            controlId: newControl.id,
            questionText: question.questionText,
            fieldType: question.fieldType,
            options: question.options,
            isRequired: question.isRequired,
            displayOrder: question.displayOrder,
          }, { transaction });
        }
      }
    }

    return newFramework;
  });

  logger.info(`Framework ${source.id} cloned to ${clone.id} (v${newVersion}) by user ${req.user.id}`);
  return res.status(201).json({ data: clone });
}

/**
 * PATCH /api/frameworks/:id/publish
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function publishFrameworkHandler(req, res) {
  const framework = await Framework.findByPk(req.params.id);
  if (!framework) {
    return res.status(404).json({
      error: 'Framework not found',
      code: 'FRAMEWORK_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  if (framework.status !== 'draft') {
    return res.status(409).json({
      error: `Cannot publish a framework with status "${framework.status}"`,
      code: 'FRAMEWORK_NOT_DRAFT',
      correlationId: req.correlationId,
    });
  }

  await framework.update({ status: 'published' });
  logger.info(`Framework ${framework.id} published by user ${req.user.id}`);
  return res.json({ data: framework });
}

/**
 * PATCH /api/frameworks/:id/archive
 * @param {import('express').Request} req
 * @param {import('express').Response} res
 */
export async function archiveFrameworkHandler(req, res) {
  const framework = await Framework.findByPk(req.params.id);
  if (!framework) {
    return res.status(404).json({
      error: 'Framework not found',
      code: 'FRAMEWORK_NOT_FOUND',
      correlationId: req.correlationId,
    });
  }

  await framework.update({ status: 'archived' });
  logger.info(`Framework ${framework.id} archived by user ${req.user.id}`);
  return res.json({ data: framework });
}

/**
 * @param {string} version
 * @returns {string}
 */
function incrementVersion(version) {
  const parts = version.split('.');
  const minor = parseInt(parts[1] || '0', 10) + 1;
  return `${parts[0]}.${minor}`;
}
