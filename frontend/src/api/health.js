import client from './client.js';

/** Fetches the backend health-check status. */
export const getHealth = () => client.get('/health');
