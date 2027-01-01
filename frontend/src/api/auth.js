import client from './client.js';

/**
 * Authenticates a user with email and password.
 * @param {object} credentials
 * @param {string} credentials.email
 * @param {string} credentials.password
 * @returns {Promise<import('axios').AxiosResponse>}
 */
export const login = (credentials) => client.post('/auth/login', credentials);

/** Logs the current user out, clearing the session cookie. */
export const logout = () => client.post('/auth/logout');

/** Fetches the currently authenticated user's profile. */
export const getMe = () => client.get('/auth/me');

/**
 * Requests a password-reset OTP.
 * @param {string} email
 */
export const requestPasswordReset = (email) =>
  client.post('/auth/forgot-password', { email });

/**
 * Resets the password using an OTP.
 * @param {object} payload
 * @param {string} payload.email
 * @param {string} payload.otp
 * @param {string} payload.newPassword
 */
export const resetPassword = (payload) => client.post('/auth/reset-password', payload);
