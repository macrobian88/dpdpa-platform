import api from './axios.js';

/**
 * Lists users in an organization.
 * @param {string} orgId
 * @param {object} [params] - { page, limit, search }
 * @returns {Promise<import('axios').AxiosResponse<{data: Array, meta: object}>>}
 */
export const listOrgUsers = (orgId, params) => api.get(`/orgs/${orgId}/users`, { params });

/**
 * Invites a user to an organization.
 * @param {string} orgId
 * @param {object} payload - { name, email, phone, role }
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const inviteOrgUser = (orgId, payload) => api.post(`/orgs/${orgId}/users`, payload);

/**
 * Updates a user's role within an organization.
 * @param {string} orgId
 * @param {string} userId
 * @param {object} payload - { role }
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const updateOrgUserRole = (orgId, userId, payload) => api.patch(`/orgs/${orgId}/users/${userId}`, payload);
