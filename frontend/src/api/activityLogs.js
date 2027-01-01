import api from './axios.js';

/**
 * Fetches paginated activity logs with optional filters.
 * @param {object} params - Query parameters
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const listActivityLogs = (params) => api.get('/activity-logs', { params });

/**
 * Downloads activity logs as CSV.
 * @param {object} params - Filter parameters
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const exportActivityLogs = (params) =>
  api.get('/activity-logs/export', { params, responseType: 'blob' });
