import api from './axios.js';

/**
 * @param {string} auditId1
 * @param {string} auditId2
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const compareAudits = (auditId1, auditId2) =>
  api.get('/reports/compare-audits', { params: { audit_id_1: auditId1, audit_id_2: auditId2 } });

/**
 * @param {string} frameworkId
 * @param {string[]} orgIds
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const compareOrgs = (frameworkId, orgIds) =>
  api.get('/reports/compare-orgs', { params: { framework_id: frameworkId, org_ids: orgIds } });
