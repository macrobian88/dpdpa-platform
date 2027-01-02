import api from './axios.js';

/** @returns {Promise} List of platform default settings */
export const listPlatformSettings = () => api.get('/settings/platform');

/** @param {Record<string, *>} settings */
export const updatePlatformSettings = (settings) => api.patch('/settings/platform', { settings });

/** @param {string} orgId */
export const getOrgSettings = (orgId) => api.get(`/organizations/${orgId}/settings`);

/** @param {string} orgId @param {Record<string, *>} settings */
export const updateOrgSettings = (orgId, settings) => api.patch(`/organizations/${orgId}/settings`, { settings });

/** @param {string} orgId @param {string} key */
export const deleteOrgSetting = (orgId, key) => api.delete(`/organizations/${orgId}/settings/${key}`);
