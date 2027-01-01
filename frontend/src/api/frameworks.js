import api from './axios.js';

/** @param {object} [params] - { status, type, page, limit } */
export const listFrameworks = (params) => api.get('/frameworks', { params });

/** @param {string} id */
export const getFramework = (id) => api.get(`/frameworks/${id}`);

/** @param {object} payload - { name, description, type, version } */
export const createFramework = (payload) => api.post('/frameworks', payload);

/** @param {string} id @param {object} payload */
export const updateFramework = (id, payload) => api.patch(`/frameworks/${id}`, payload);

/** @param {string} id @param {{ version?: string }} payload */
export const cloneFramework = (id, payload) => api.post(`/frameworks/${id}/clone`, payload);

/** @param {string} id */
export const publishFramework = (id) => api.patch(`/frameworks/${id}/publish`);

/** @param {string} id */
export const archiveFramework = (id) => api.patch(`/frameworks/${id}/archive`);

/** @param {string} frameworkId @param {object} payload */
export const createSection = (frameworkId, payload) =>
  api.post(`/frameworks/${frameworkId}/sections`, payload);

/** @param {string} frameworkId */
export const listSections = (frameworkId) => api.get(`/frameworks/${frameworkId}/sections`);

/** @param {string} frameworkId @param {string} sectionId @param {object} payload */
export const updateSection = (frameworkId, sectionId, payload) =>
  api.patch(`/frameworks/${frameworkId}/sections/${sectionId}`, payload);

/** @param {string} frameworkId @param {string} sectionId */
export const deleteSection = (frameworkId, sectionId) =>
  api.delete(`/frameworks/${frameworkId}/sections/${sectionId}`);

/** @param {string} sectionId @param {object} payload */
export const createControl = (sectionId, payload) =>
  api.post(`/sections/${sectionId}/controls`, payload);

/** @param {string} sectionId */
export const listControls = (sectionId) => api.get(`/sections/${sectionId}/controls`);

/** @param {string} sectionId @param {string} controlId @param {object} payload */
export const updateControl = (sectionId, controlId, payload) =>
  api.patch(`/sections/${sectionId}/controls/${controlId}`, payload);

/** @param {string} sectionId @param {string} controlId */
export const deleteControl = (sectionId, controlId) =>
  api.delete(`/sections/${sectionId}/controls/${controlId}`);

/** @param {string} controlId @param {{ targetSectionId: string, displayOrder?: number }} payload */
export const moveControl = (controlId, payload) =>
  api.patch(`/controls/${controlId}/move`, payload);

/** @param {string} controlId @param {object} payload */
export const createQuestion = (controlId, payload) =>
  api.post(`/controls/${controlId}/questions`, payload);

/** @param {string} controlId */
export const listQuestions = (controlId) => api.get(`/controls/${controlId}/questions`);

/** @param {string} controlId @param {string} questionId @param {object} payload */
export const updateQuestion = (controlId, questionId, payload) =>
  api.patch(`/controls/${controlId}/questions/${questionId}`, payload);

/** @param {string} controlId @param {string} questionId */
export const deleteQuestion = (controlId, questionId) =>
  api.delete(`/controls/${controlId}/questions/${questionId}`);

/** @param {string} id */
export const exportFramework = (id) =>
  api.get(`/frameworks/${id}/export`, { responseType: 'blob' });

/** @param {string} id */
export const exportTemplate = (id) =>
  api.get(`/frameworks/${id}/export-template`, { responseType: 'blob' });

/** @param {string} id @param {File} file */
export const importFramework = (id, file) => {
  const form = new FormData();
  form.append('file', file);
  return api.post(`/frameworks/${id}/import`, form, { headers: { 'Content-Type': 'multipart/form-data' } });
};

/** @param {string} id @param {string} importId */
export const confirmImport = (id, importId) =>
  api.post(`/frameworks/${id}/import/confirm`, { importId });
