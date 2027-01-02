import {
  getPlatformSettings,
  updatePlatformSetting,
  getSettings,
  setTenantSetting,
  removeTenantSetting,
} from '../services/settings.js';

/**
 * GET /api/settings/platform — list all platform defaults.
 */
export async function listPlatformSettingsHandler(req, res) {
  const settings = await getPlatformSettings();
  res.json({
    data: settings.map((s) => ({
      key: s.settingKey,
      value: s.settingValue,
      description: s.description,
      updatedAt: s.updatedAt,
    })),
  });
}

/**
 * PATCH /api/settings/platform — update platform defaults.
 */
export async function updatePlatformSettingsHandler(req, res) {
  const { settings } = req.body;
  const results = [];

  for (const [key, value] of Object.entries(settings)) {
    const setting = await updatePlatformSetting(key, value, req.user.id);
    results.push({ key, value: setting.settingValue });
  }

  res.json({ data: results });
}

/**
 * GET /api/organizations/:orgId/settings — merged settings for org.
 */
export async function getOrgSettingsHandler(req, res) {
  const merged = await getSettings(req.tenantId);
  res.json({ data: merged });
}

/**
 * PATCH /api/organizations/:orgId/settings — set tenant overrides.
 */
export async function updateOrgSettingsHandler(req, res) {
  const { settings } = req.body;
  const results = [];

  for (const [key, value] of Object.entries(settings)) {
    const setting = await setTenantSetting(req.tenantId, key, value, req.user.id);
    results.push({ key, value: setting.settingValue });
  }

  res.json({ data: results });
}

/**
 * DELETE /api/organizations/:orgId/settings/:key — remove a tenant override.
 */
export async function deleteOrgSettingHandler(req, res) {
  const deleted = await removeTenantSetting(req.tenantId, req.params.key);
  if (!deleted) {
    return res.status(404).json({ error: 'Setting override not found' });
  }
  res.json({ data: { key: req.params.key, reverted: true } });
}
