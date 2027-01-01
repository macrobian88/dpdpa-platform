import api from './axios.js';

/**
 * @param {object} [params] - { search, industry, is_sdf, status, parent_id, page, limit }
 * @returns {Promise<import('axios').AxiosResponse<{data: Array, meta: object}>>}
 */
export const listOrganizations = (params) => api.get('/organizations', { params });

/**
 * @param {string} id
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const getOrganization = (id) => api.get(`/organizations/${id}`);

/**
 * @param {object} payload
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const createOrganization = (payload) => api.post('/organizations', payload);

/**
 * @param {string} id
 * @param {object} payload
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const updateOrganization = (id, payload) => api.patch(`/organizations/${id}`, payload);

/**
 * @param {string} id
 * @param {{ isSdf: boolean, sdfEffectiveDate?: string }} payload
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const toggleSdf = (id, payload) => api.patch(`/organizations/${id}/sdf`, payload);

/**
 * @param {string} parentId
 * @param {object} [params] - { depth, status, search, page, limit }
 * @returns {Promise<import('axios').AxiosResponse<{data: Array, meta: object}>>}
 */
export const listSubOrgs = (parentId, params) => api.get(`/organizations/${parentId}/sub-orgs`, { params });

/**
 * @param {string} parentId
 * @param {object} payload
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const createSubOrg = (parentId, payload) => api.post(`/organizations/${parentId}/sub-orgs`, payload);

/**
 * @param {string} id
 * @param {{ reason: string }} payload
 * @returns {Promise<import('axios').AxiosResponse<{data: object, meta: object}>>}
 */
export const suspendOrg = (id, payload) => api.patch(`/organizations/${id}/suspend`, payload);

/**
 * @param {string} id
 * @returns {Promise<import('axios').AxiosResponse<{data: object, meta: object}>>}
 */
export const reactivateOrg = (id) => api.patch(`/organizations/${id}/reactivate`);

/**
 * @param {string} id
 * @returns {Promise<import('axios').AxiosResponse<{data: object, meta: object}>>}
 */
export const deleteOrg = (id) => api.delete(`/organizations/${id}`);

/**
 * @param {string} orgId
 * @returns {Promise<import('axios').AxiosResponse<{data: {exportId: string, status: string}}>>}
 */
export const initiateExport = (orgId) => api.post(`/organizations/${orgId}/export`);

/**
 * @param {string} orgId
 * @param {string} exportId
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const getExportStatus = (orgId, exportId) =>
  api.get(`/organizations/${orgId}/export/${exportId}/status`);

/**
 * @param {string} orgId
 * @param {string} exportId
 * @returns {Promise<import('axios').AxiosResponse<{data: {downloadUrl: string, expiresIn: number, fileSize: number|null}}>>}
 */
export const downloadExport = (orgId, exportId) =>
  api.get(`/organizations/${orgId}/export/${exportId}/download`);
