import api from './axios.js';

/** @param {string} auditId @param {object} [params] - { status, priority, overdue, page, limit } */
export const listQueries = (auditId, params) => api.get(`/audits/${auditId}/queries`, { params });

/** @param {string} auditId @param {object} payload - { subject, description, priority, controlId } */
export const createQuery = (auditId, payload) => api.post(`/audits/${auditId}/queries`, payload);

/** @param {string} id */
export const getQueryDetail = (id) => api.get(`/queries/${id}`);

/** @param {string} id @param {object} payload - { message } */
export const addQueryMessage = (id, payload) => api.post(`/queries/${id}/messages`, payload);

/** @param {string} id */
export const closeQuery = (id) => api.patch(`/queries/${id}/close`);

/** @param {string} id */
export const escalateQuery = (id) => api.patch(`/queries/${id}/escalate`);
