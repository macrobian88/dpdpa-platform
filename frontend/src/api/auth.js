import api from './axios.js';

/**
 * Authenticates a user with email and password.
 * @param {object} credentials
 * @param {string} credentials.email
 * @param {string} credentials.password
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const login = (credentials) => api.post('/auth/login', credentials);

/**
 * Logs the current user out, clearing the session cookie.
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const logout = () => api.post('/auth/logout');

/**
 * Fetches the currently authenticated user's profile and memberships.
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const getMe = () => api.get('/auth/me');

/**
 * Refreshes the access token using the httpOnly refresh_token cookie.
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const refresh = () => api.post('/auth/refresh');

/**
 * Session heartbeat — updates last_active_at on the server.
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const heartbeat = () => api.get('/auth/heartbeat');

/**
 * Requests a one-time password for authentication.
 * @param {object} payload
 * @param {string} payload.email
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const requestOtp = (payload) => api.post('/auth/request-otp', payload);

/**
 * Verifies a one-time password.
 * @param {object} payload
 * @param {string} payload.email
 * @param {string} payload.otp
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const verifyOtp = (payload) => api.post('/auth/verify-otp', payload);

/**
 * Requests a password-reset OTP.
 * @param {string} email
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const requestPasswordReset = (email) =>
  api.post('/auth/forgot-password', { email });

/**
 * Resets the password using an OTP.
 * @param {object} payload
 * @param {string} payload.email
 * @param {string} payload.otp
 * @param {string} payload.newPassword
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const resetPassword = (payload) => api.post('/auth/reset-password', payload);
