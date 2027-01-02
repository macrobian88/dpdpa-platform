import api from './axios.js';

/** @param {string} orgId */
export const getOrgBranding = (orgId) => api.get(`/organizations/${orgId}/branding`);

/** @param {string} orgId @param {object} fields */
export const updateOrgBranding = (orgId, fields) => api.patch(`/organizations/${orgId}/branding`, fields);

/** @param {string} orgId @param {FormData} formData */
export const uploadLogo = (orgId, formData) => api.post(`/organizations/${orgId}/branding/logo`, formData);

/** @param {string} orgId @param {FormData} formData */
export const uploadFavicon = (orgId, formData) => api.post(`/organizations/${orgId}/branding/favicon`, formData);

/** @param {string} orgId @param {string} template */
export const getEmailPreview = (orgId, template) =>
  api.get(`/organizations/${orgId}/branding/email-preview`, {
    params: { template },
    responseType: 'text',
    transformResponse: [(data) => data],
  });
