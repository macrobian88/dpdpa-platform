import PlatformSetting from '../models/PlatformSetting.js';
import TenantSetting from '../models/TenantSetting.js';
import { withTenantTransaction } from './tenantContext.js';

/**
 * Get a single setting value. Checks tenant override first, falls back to platform default.
 * @param {string} tenantId
 * @param {string} key
 * @param {object} [transaction]
 * @returns {Promise<*>} The setting value (parsed from JSONB)
 */
export async function getSetting(tenantId, key, transaction) {
  if (tenantId) {
    const tenantSetting = await TenantSetting.findOne({
      where: { tenantId, settingKey: key },
      ...(transaction && { transaction }),
    });
    if (tenantSetting) return tenantSetting.settingValue;
  }

  const platformSetting = await PlatformSetting.findOne({
    where: { settingKey: key },
    ...(transaction && { transaction }),
  });
  return platformSetting ? platformSetting.settingValue : null;
}

/**
 * Get all settings for a tenant — merged platform defaults + tenant overrides.
 * @param {string} tenantId
 * @param {object} [transaction]
 * @returns {Promise<Record<string, { value: *, source: 'platform'|'tenant', description?: string }>>}
 */
export async function getSettings(tenantId, transaction) {
  const platformSettings = await PlatformSetting.findAll({
    ...(transaction && { transaction }),
  });

  const merged = {};
  for (const ps of platformSettings) {
    merged[ps.settingKey] = {
      value: ps.settingValue,
      source: 'platform',
      description: ps.description,
    };
  }

  if (tenantId) {
    const tenantSettings = await TenantSetting.findAll({
      where: { tenantId },
      ...(transaction && { transaction }),
    });
    for (const ts of tenantSettings) {
      merged[ts.settingKey] = {
        value: ts.settingValue,
        source: 'tenant',
        description: merged[ts.settingKey]?.description || null,
      };
    }
  }

  return merged;
}

/**
 * Get all platform default settings.
 * @returns {Promise<Array>}
 */
export async function getPlatformSettings() {
  return PlatformSetting.findAll({ order: [['settingKey', 'ASC']] });
}

/**
 * Update a platform default setting.
 * @param {string} key
 * @param {*} value
 * @param {string} userId
 * @returns {Promise<object>}
 */
export async function updatePlatformSetting(key, value, userId) {
  const [setting, created] = await PlatformSetting.upsert({
    settingKey: key,
    settingValue: value,
    updatedBy: userId,
  }, { returning: true });
  return setting || created;
}

/**
 * Set a tenant-scoped setting override (upsert).
 * @param {string} tenantId
 * @param {string} key
 * @param {*} value
 * @param {string} userId
 * @returns {Promise<object>}
 */
export async function setTenantSetting(tenantId, key, value, userId) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const [setting] = await TenantSetting.upsert({
      tenantId,
      settingKey: key,
      settingValue: value,
      updatedBy: userId,
    }, { transaction, returning: true });
    return setting;
  });
}

/**
 * Remove a tenant override, reverting to platform default.
 * @param {string} tenantId
 * @param {string} key
 * @returns {Promise<boolean>} true if a row was deleted
 */
export async function removeTenantSetting(tenantId, key) {
  return withTenantTransaction(tenantId, async (transaction) => {
    const deleted = await TenantSetting.destroy({
      where: { tenantId, settingKey: key },
      transaction,
    });
    return deleted > 0;
  });
}
