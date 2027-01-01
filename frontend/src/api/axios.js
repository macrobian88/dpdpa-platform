import axios from 'axios';

const MUTATING_METHODS = new Set(['post', 'put', 'patch', 'delete']);

/**
 * Pre-configured Axios instance for all API calls.
 * Uses httpOnly cookies for auth — NO Authorization headers.
 * @type {import('axios').AxiosInstance}
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  withCredentials: true,
  headers: { 'Content-Type': 'application/json' },
});

/**
 * Reads the csrf_token cookie value from document.cookie.
 * @returns {string|undefined}
 */
function getCsrfToken() {
  return document.cookie
    .split('; ')
    .find((c) => c.startsWith('csrf_token='))
    ?.split('=')[1];
}

let isRefreshing = false;
let refreshQueue = [];

/**
 * Queues a request while a token refresh is in flight.
 * @param {Function} resolve
 * @param {Function} reject
 */
function queueRequest(resolve, reject) {
  refreshQueue.push({ resolve, reject });
}

/**
 * Drains the refresh queue — retries or rejects all queued requests.
 * @param {Error|null} error
 */
function drainQueue(error) {
  refreshQueue.forEach(({ resolve, reject }) => {
    if (error) {
      reject(error);
    } else {
      resolve();
    }
  });
  refreshQueue = [];
}

api.interceptors.request.use((config) => {
  if (MUTATING_METHODS.has(config.method)) {
    const csrfToken = getCsrfToken();
    if (csrfToken) {
      config.headers['X-CSRF-Token'] = csrfToken;
    }
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error.config;
    const status = error.response?.status;
    const code = error.response?.data?.code;
    const correlationId = error.response?.data?.correlationId;

    if (status === 401 && code === 'AUTH_TOKEN_EXPIRED' && !originalRequest._retry) {
      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          queueRequest(
            () => resolve(api(originalRequest)),
            reject
          );
        });
      }

      originalRequest._retry = true;
      isRefreshing = true;

      try {
        await api.post('/auth/refresh');
        drainQueue(null);
        return api(originalRequest);
      } catch (refreshError) {
        drainQueue(refreshError);
        window.dispatchEvent(new CustomEvent('auth:expired'));
        return Promise.reject(refreshError);
      } finally {
        isRefreshing = false;
      }
    }

    if (status === 401 && code === 'AUTH_TOKEN_INVALID') {
      window.dispatchEvent(new CustomEvent('auth:expired'));
      return Promise.reject(error);
    }

    if (status === 403) {
      if (code === 'CSRF_MISMATCH' && !originalRequest._csrfRetry) {
        originalRequest._csrfRetry = true;
        const freshToken = getCsrfToken();
        if (freshToken) {
          originalRequest.headers['X-CSRF-Token'] = freshToken;
          return api(originalRequest);
        }
      }

      if (code === 'ORG_SUSPENDED') {
        window.dispatchEvent(new CustomEvent('org:suspended'));
      } else {
        window.dispatchEvent(
          new CustomEvent('auth:forbidden', {
            detail: { message: error.response?.data?.error || 'Access denied' },
          })
        );
      }
      return Promise.reject(error);
    }

    if (status === 429) {
      window.dispatchEvent(
        new CustomEvent('app:rate-limited', {
          detail: { message: 'Too many requests, please slow down' },
        })
      );
      return Promise.reject(error);
    }

    if (status >= 500) {
      window.dispatchEvent(
        new CustomEvent('app:server-error', {
          detail: {
            message: 'Something went wrong',
            correlationId,
          },
        })
      );
      return Promise.reject(error);
    }

    return Promise.reject(error);
  }
);

export default api;
