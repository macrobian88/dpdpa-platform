import api from './axios.js';

/** @returns {Promise<import('axios').AxiosResponse>} */
export const listScheduledReports = (params) => api.get('/scheduled-reports', { params });

/** @param {string} id */
export const getScheduledReport = (id) => api.get(`/scheduled-reports/${id}`);

/** @param {object} payload */
export const createScheduledReport = (payload) => api.post('/scheduled-reports', payload);

/** @param {string} id @param {object} payload */
export const updateScheduledReport = (id, payload) => api.put(`/scheduled-reports/${id}`, payload);

/** @param {string} id */
export const deleteScheduledReport = (id) => api.delete(`/scheduled-reports/${id}`);

/** @param {string} id */
export const runScheduledReport = (id) => api.post(`/scheduled-reports/${id}/run`);
