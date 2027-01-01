import api from './axios.js';

/**
 * @param {string} auditId
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const getGapAnalysis = (auditId) =>
  api.get(`/audits/${auditId}/gap-analysis`);

/**
 * @param {string} auditId
 * @param {Object} data
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const createRemediation = (auditId, data) =>
  api.post(`/audits/${auditId}/remediation`, data);

/**
 * @param {string} itemId
 * @param {Object} data
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const updateRemediation = (itemId, data) =>
  api.patch(`/remediation/${itemId}`, data);

/**
 * @param {string} auditId
 * @param {'csv'|'pdf'} format
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const exportGapAnalysis = (auditId, format) =>
  api.get(`/audits/${auditId}/gap-analysis/export`, {
    params: { format },
    responseType: 'blob',
  });
