import api from './axios.js';

/** @returns {Promise<import('axios').AxiosResponse>} */
export const getPlatformAdminDashboard = () => api.get('/dashboard/platform-admin');

/** @returns {Promise<import('axios').AxiosResponse>} */
export const getAssessorDashboard = () => api.get('/dashboard/assessor');

/**
 * @param {string} orgId
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const getOrgDashboard = (orgId) => api.get('/dashboard/org', { params: { org_id: orgId } });
