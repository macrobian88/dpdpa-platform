import { withTenantTransaction } from './tenantContext.js';
import PlatformQueryTemplate from '../models/PlatformQueryTemplate.js';
import TenantQueryTemplate from '../models/TenantQueryTemplate.js';
import User from '../models/User.js';

const INCLUDE_CREATOR = [{ model: User, as: 'creator', attributes: ['id', 'name', 'email'] }];

/**
 * Merges platform + tenant templates for a given org's tenant.
 * Platform templates are read without RLS; tenant templates go through withTenantTransaction.
 * @param {string} tenantId
 * @returns {Promise<{ platform: object[], tenant: object[] }>}
 */
export async function getTemplatesForOrg(tenantId) {
  const [platform, tenant] = await Promise.all([
    PlatformQueryTemplate.findAll({
      where: { isActive: true },
      include: INCLUDE_CREATOR,
      order: [['name', 'ASC']],
    }),
    withTenantTransaction(tenantId, async (transaction) => {
      return TenantQueryTemplate.findAll({
        where: { isActive: true },
        include: INCLUDE_CREATOR,
        order: [['name', 'ASC']],
        transaction,
      });
    }),
  ]);

  return { platform, tenant };
}

/**
 * CRUD helpers for platform query templates (no RLS, no transaction needed).
 */
export async function listPlatformTemplates() {
  return PlatformQueryTemplate.findAll({
    include: INCLUDE_CREATOR,
    order: [['name', 'ASC']],
  });
}

export async function createPlatformTemplate(data) {
  return PlatformQueryTemplate.create(data);
}

export async function updatePlatformTemplate(id, data) {
  const template = await PlatformQueryTemplate.findByPk(id);
  if (!template) return null;
  await template.update(data);
  return template;
}

export async function deletePlatformTemplate(id) {
  const template = await PlatformQueryTemplate.findByPk(id);
  if (!template) return null;
  await template.destroy();
  return true;
}

/**
 * CRUD helpers for tenant query templates (RLS via withTenantTransaction).
 */
export async function listTenantTemplates(tenantId) {
  return withTenantTransaction(tenantId, async (transaction) => {
    return TenantQueryTemplate.findAll({
      include: INCLUDE_CREATOR,
      order: [['name', 'ASC']],
      transaction,
    });
  });
}

export async function createTenantTemplate(tenantId, data) {
  return withTenantTransaction(tenantId, async (transaction) => {
    return TenantQueryTemplate.create({ ...data, tenantId }, { transaction });
  });
}

export async function updateTenantTemplate(tenantId, id, data) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const template = await TenantQueryTemplate.findByPk(id, { transaction });
    if (!template) return null;
    await template.update(data, { transaction });
    return template;
  });
}

export async function deleteTenantTemplate(tenantId, id) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const template = await TenantQueryTemplate.findByPk(id, { transaction });
    if (!template) return null;
    await template.destroy({ transaction });
    return true;
  });
}
