import api from './axios.js';

/**
 * Requests a one-time password for authentication.
 * @param {string} email
 * @returns {Promise<import('axios').AxiosResponse<{message: string}>>}
 */
export const requestOtp = (email) => api.post('/auth/request-otp', { email });

/**
 * Verifies a one-time password. On success, sets httpOnly auth cookies
 * automatically via Set-Cookie headers and returns the user profile.
 * @param {string} email
 * @param {string} otp
 * @returns {Promise<import('axios').AxiosResponse<{user: object}>>}
 */
export const verifyOtp = (email, otp) => api.post('/auth/verify-otp', { email, otp });

/**
 * Refreshes the access token using the httpOnly refresh_token cookie.
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const refresh = () => api.post('/auth/refresh');

/**
 * Logs the current user out, clearing all auth cookies server-side.
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const logout = () => api.post('/auth/logout');

/**
 * Session heartbeat — confirms auth is still valid.
 * @returns {Promise<import('axios').AxiosResponse<{ok: boolean}>>}
 */
export const heartbeat = () => api.get('/auth/heartbeat');

/**
 * Lists the current user's active sessions.
 * @returns {Promise<import('axios').AxiosResponse<{data: Array}>>}
 */
export const listSessions = () => api.get('/auth/sessions');

/**
 * Revokes a specific session by ID.
 * @param {string} sessionId
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const revokeSession = (sessionId) => api.delete(`/auth/sessions/${sessionId}`);

/**
 * Force logout all sessions for the current user.
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const revokeAllSessions = () => api.delete('/auth/sessions');
