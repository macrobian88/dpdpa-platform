import api from './axios.js';

/** @param {string} auditId @param {object} [params] - { section_id, scan_status, is_stale, stale_threshold } */
export const listAuditEvidence = (auditId, params) =>
  api.get(`/audits/${auditId}/evidence`, { params });

/** @param {string} id */
export const previewEvidence = (id) => api.get(`/evidence/${id}/preview`);

/** @param {string} id */
export const getEvidenceVersions = (id) => api.get(`/evidence/${id}/versions`);

/** @param {string} auditId @param {object} [params] - { section_id } */
export const downloadAllEvidence = (auditId, params) =>
  api.get(`/audits/${auditId}/evidence/download-all`, { params });

/** @param {string} auditId @param {string} responseId @param {FormData} formData */
export const uploadEvidence = (auditId, responseId, formData) =>
  api.post(`/audits/${auditId}/responses/${responseId}/evidence`, formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

/** @param {string} auditId @param {string} responseId @param {string} evidenceId */
export const deleteEvidence = (auditId, responseId, evidenceId) =>
  api.delete(`/audits/${auditId}/responses/${responseId}/evidence/${evidenceId}`);

// --- Evidence Templates ---

/** @param {string} controlId */
export const getControlTemplates = (controlId) =>
  api.get(`/controls/${controlId}/templates`);

/** @param {string} id */
export const downloadTemplate = (id) => api.get(`/evidence-templates/${id}/download`);

// --- Platform Evidence Templates ---

/** @param {object} [params] */
export const listPlatformTemplates = (params) =>
  api.get('/platform-evidence-templates', { params });

/** @param {string} id */
export const getPlatformTemplate = (id) =>
  api.get(`/platform-evidence-templates/${id}`);

/** @param {FormData} formData */
export const createPlatformTemplate = (formData) =>
  api.post('/platform-evidence-templates', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

/** @param {string} id @param {object} data */
export const updatePlatformTemplate = (id, data) =>
  api.put(`/platform-evidence-templates/${id}`, data);

/** @param {string} id */
export const deletePlatformTemplate = (id) =>
  api.delete(`/platform-evidence-templates/${id}`);

// --- Tenant Evidence Templates ---

/** @param {object} [params] */
export const listTenantTemplates = (params) =>
  api.get('/evidence-templates', { params });

/** @param {FormData} formData */
export const createTenantTemplate = (formData) =>
  api.post('/evidence-templates', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });

/** @param {string} id @param {object} data */
export const updateTenantTemplate = (id, data) =>
  api.put(`/evidence-templates/${id}`, data);

/** @param {string} id */
export const deleteTenantTemplate = (id) =>
  api.delete(`/evidence-templates/${id}`);
