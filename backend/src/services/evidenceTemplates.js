import PlatformEvidenceTemplate from '../models/PlatformEvidenceTemplate.js';
import TenantEvidenceTemplate from '../models/TenantEvidenceTemplate.js';
import User from '../models/User.js';
import FrameworkControl from '../models/FrameworkControl.js';

const TEMPLATE_INCLUDES = [
  { model: User, as: 'creator', attributes: ['id', 'email', 'fullName'] },
  { model: FrameworkControl, as: 'control', attributes: ['id', 'controlRef', 'title'] },
];

// --- Platform templates ---

/**
 * @param {object} opts
 * @returns {Promise<Array>}
 */
export async function listPlatformTemplates({ isActive } = {}) {
  const where = {};
  if (isActive !== undefined) where.isActive = isActive;
  return PlatformEvidenceTemplate.findAll({ where, include: TEMPLATE_INCLUDES, order: [['createdAt', 'DESC']] });
}

/** @param {string} id */
export async function getPlatformTemplate(id) {
  return PlatformEvidenceTemplate.findByPk(id, { include: TEMPLATE_INCLUDES });
}

/** @param {object} data */
export async function createPlatformTemplate(data) {
  return PlatformEvidenceTemplate.create(data);
}

/** @param {string} id @param {object} updates */
export async function updatePlatformTemplate(id, updates) {
  const template = await PlatformEvidenceTemplate.findByPk(id);
  if (!template) return null;
  await template.update(updates);
  return template;
}

/** @param {string} id */
export async function deletePlatformTemplate(id) {
  const template = await PlatformEvidenceTemplate.findByPk(id);
  if (!template) return false;
  await template.destroy();
  return true;
}

// --- Tenant templates ---

/** @param {object} opts @param {import('sequelize').Transaction} transaction */
export async function listTenantTemplates({ isActive } = {}, transaction) {
  const where = {};
  if (isActive !== undefined) where.isActive = isActive;
  return TenantEvidenceTemplate.findAll({ where, include: TEMPLATE_INCLUDES, order: [['createdAt', 'DESC']], transaction });
}

/** @param {string} id @param {import('sequelize').Transaction} transaction */
export async function getTenantTemplate(id, transaction) {
  return TenantEvidenceTemplate.findByPk(id, { include: TEMPLATE_INCLUDES, transaction });
}

/** @param {object} data @param {import('sequelize').Transaction} transaction */
export async function createTenantTemplate(data, transaction) {
  return TenantEvidenceTemplate.create(data, { transaction });
}

/** @param {string} id @param {object} updates @param {import('sequelize').Transaction} transaction */
export async function updateTenantTemplate(id, updates, transaction) {
  const template = await TenantEvidenceTemplate.findByPk(id, { transaction });
  if (!template) return null;
  await template.update(updates, { transaction });
  return template;
}

/** @param {string} id @param {import('sequelize').Transaction} transaction */
export async function deleteTenantTemplate(id, transaction) {
  const template = await TenantEvidenceTemplate.findByPk(id, { transaction });
  if (!template) return false;
  await template.destroy({ transaction });
  return true;
}

// --- Merged templates for a control ---

/**
 * Lists both platform and tenant templates for a control.
 * @param {string} controlId
 * @param {import('sequelize').Transaction} transaction
 * @returns {Promise<{platform: Array, tenant: Array}>}
 */
export async function getTemplatesForControl(controlId, transaction) {
  const platform = await PlatformEvidenceTemplate.findAll({
    where: { isActive: true },
    include: TEMPLATE_INCLUDES,
    transaction,
  });

  const tenant = await TenantEvidenceTemplate.findAll({
    where: { isActive: true },
    include: TEMPLATE_INCLUDES,
    transaction,
  });

  const filterByControl = (list) => list.filter(
    (t) => t.controlId === controlId || t.controlId === null
  );

  return {
    platform: filterByControl(platform),
    tenant: filterByControl(tenant),
  };
}
