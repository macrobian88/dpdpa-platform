import api from './axios.js';

/** @param {object} [params] - { orgId, status, assessorId, page, limit } */
export const listAudits = (params) => api.get('/audits', { params });

/** @param {string} id */
export const getAudit = (id) => api.get(`/audits/${id}`);

/** @param {string} orgId @param {object} payload */
export const createAudit = (orgId, payload) => api.post(`/orgs/${orgId}/audits`, payload);

/** @param {string} id @param {string} status */
export const updateAuditStatus = (id, status) => api.patch(`/audits/${id}/status`, { status });

/** @param {string} id @param {object} payload - { userId, role } */
export const addAssignee = (id, payload) => api.post(`/audits/${id}/assignees`, payload);

/** @param {string} id @param {string} userId */
export const removeAssignee = (id, userId) => api.delete(`/audits/${id}/assignees/${userId}`);

/** @param {string} id */
export const applySdf = (id) => api.post(`/audits/${id}/apply-sdf`);

/** @param {string} auditId @param {string} responseId @param {object} payload - { reason } */
export const unlockResponse = (auditId, responseId, payload) =>
  api.patch(`/audits/${auditId}/responses/${responseId}/unlock`, payload);

/** @param {string} auditId */
export const listDelegates = (auditId) => api.get(`/audits/${auditId}/delegates`);

/** @param {string} auditId @param {object} payload - { userId, sectionIds } */
export const createDelegates = (auditId, payload) => api.post(`/audits/${auditId}/delegates`, payload);

/** @param {string} auditId @param {string} delegateId */
export const removeDelegate = (auditId, delegateId) => api.delete(`/audits/${auditId}/delegates/${delegateId}`);

/** @param {string} auditId */
export const initiateSignoff = (auditId) => api.post(`/audits/${auditId}/signoff`);

/** @param {string} auditId @param {object} payload - { otp } */
export const verifySignoff = (auditId, payload) => api.post(`/audits/${auditId}/signoff/verify`, payload);

/** @param {string} auditId */
export const listSignoffs = (auditId) => api.get(`/audits/${auditId}/signoffs`);
