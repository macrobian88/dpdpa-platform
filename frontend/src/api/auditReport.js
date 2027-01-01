import api from './axios.js';

/**
 * Triggers PDF report generation.
 * @param {string} auditId
 * @param {'full'|'executive'} type
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const generateReport = (auditId, type) =>
  api.post(`/audits/${auditId}/report/pdf`, null, { params: { type } });

/**
 * Polls report generation status.
 * @param {string} auditId
 * @param {'full'|'executive'} type
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const getReportStatus = (auditId, type) =>
  api.get(`/audits/${auditId}/report/status`, { params: { type } });
