import client from './axios.js';

/** Fetches the backend health-check status. */
export const getHealth = () => client.get('/health');
