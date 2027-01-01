import api from './axios.js';

/**
 * Gets the current user's profile with org assignments.
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const getProfile = () => api.get('/me');

/**
 * Updates the current user's name and/or phone.
 * @param {object} payload - { name?, phone? }
 * @returns {Promise<import('axios').AxiosResponse<{data: object}>>}
 */
export const updateProfile = (payload) => api.patch('/me', payload);
