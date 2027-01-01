import api from './axios.js';

/**
 * Lists all users (platform_admin only).
 * @param {object} params - { page, limit, search, role, status, orgId }
 * @returns {Promise<import('axios').AxiosResponse<{data: Array, meta: object}>>}
 */
export const listUsers = (params) => api.get('/admin/users', { params });

/**
 * Gets a single user by ID.
 * @param {string} id
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const getUser = (id) => api.get(`/admin/users/${id}`);

/**
 * Invites a new user.
 * @param {object} payload - { name, email, phone, isPlatformAdmin, memberships: [{orgId, role}] }
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const inviteUser = (payload) => api.post('/admin/users', payload);

/**
 * Updates a user's profile.
 * @param {string} id
 * @param {object} payload - { name, email, phone, status }
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const updateUser = (id, payload) => api.put(`/admin/users/${id}`, payload);

/**
 * Deactivates a user.
 * @param {string} id
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const deactivateUser = (id) => api.put(`/admin/users/${id}/deactivate`);

/**
 * Gets a user's org memberships.
 * @param {string} userId
 * @returns {Promise<import('axios').AxiosResponse<{data: Array}>>}
 */
export const getUserMemberships = (userId) => api.get(`/admin/users/${userId}/memberships`);

/**
 * Adds an org membership.
 * @param {string} userId
 * @param {object} payload - { orgId, role }
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const addMembership = (userId, payload) => api.post(`/admin/users/${userId}/memberships`, payload);

/**
 * Removes an org membership.
 * @param {string} userId
 * @param {string} membershipId
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const removeMembership = (userId, membershipId) => api.delete(`/admin/users/${userId}/memberships/${membershipId}`);

/**
 * Gets a user's active sessions.
 * @param {string} userId
 * @returns {Promise<import('axios').AxiosResponse<{data: Array}>>}
 */
export const getUserSessions = (userId) => api.get(`/admin/users/${userId}/sessions`);

/**
 * Force-logouts a user's session.
 * @param {string} userId
 * @param {string} sessionId
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const forceLogoutSession = (userId, sessionId) => api.delete(`/admin/users/${userId}/sessions/${sessionId}`);

/**
 * Force-logouts all of a user's sessions.
 * @param {string} userId
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const forceLogoutAll = (userId) => api.delete(`/admin/users/${userId}/sessions`);

/**
 * Gets a user's IP whitelist.
 * @param {string} userId
 * @returns {Promise<import('axios').AxiosResponse<{data: Array}>>}
 */
export const getUserIpWhitelist = (userId) => api.get(`/admin/users/${userId}/ip-whitelist`);

/**
 * Adds a CIDR to a user's IP whitelist.
 * @param {string} userId
 * @param {object} payload - { cidr, description }
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const addIpWhitelist = (userId, payload) => api.post(`/admin/users/${userId}/ip-whitelist`, payload);

/**
 * Removes a CIDR from a user's IP whitelist.
 * @param {string} userId
 * @param {string} entryId
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const removeIpWhitelist = (userId, entryId) => api.delete(`/admin/users/${userId}/ip-whitelist/${entryId}`);

/**
 * Gets a user's auth event history.
 * @param {string} userId
 * @param {object} params - { page, limit, eventType, from, to }
 * @returns {Promise<import('axios').AxiosResponse<{data: Array, meta: object}>>}
 */
export const getUserAuthEvents = (userId, params) => api.get(`/admin/users/${userId}/auth-events`, { params });

/**
 * Lists all organizations (for dropdowns).
 * @returns {Promise<import('axios').AxiosResponse<{data: Array}>>}
 */
export const listOrganizations = () => api.get('/admin/organizations');
