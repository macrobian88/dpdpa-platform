import api from './axios.js';

/** @returns merged { platform: [], tenant: [] } */
export const getMergedTemplates = () => api.get('/query-templates/merged');

/** Platform template CRUD */
export const listPlatformTemplates = () => api.get('/query-templates/platform');
export const createPlatformTemplate = (payload) => api.post('/query-templates/platform', payload);
export const updatePlatformTemplate = (id, payload) => api.put(`/query-templates/platform/${id}`, payload);
export const deletePlatformTemplate = (id) => api.delete(`/query-templates/platform/${id}`);

/** Tenant template CRUD */
export const listTenantTemplates = () => api.get('/query-templates/tenant');
export const createTenantTemplate = (payload) => api.post('/query-templates/tenant', payload);
export const updateTenantTemplate = (id, payload) => api.put(`/query-templates/tenant/${id}`, payload);
export const deleteTenantTemplate = (id) => api.delete(`/query-templates/tenant/${id}`);
