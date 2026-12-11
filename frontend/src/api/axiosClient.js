import axios from 'axios';

/**
 * Backend origin, injected at build time by Vite (see .env.example).
 * Trailing slashes are stripped so URL joining is predictable.
 */
export const API_ORIGIN = (import.meta.env.VITE_API_BASE_URL || 'http://localhost:8080').replace(/\/+$/, '');

/**
 * Error thrown for every failed API call, so UI code only ever deals with one shape.
 * `fieldErrors` carries per-field validation messages from the backend (if any).
 */
export class ApiError extends Error {
  constructor(message, { status = 0, fieldErrors = null } = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const apiClient = axios.create({
  baseURL: `${API_ORIGIN}/api`,
  // Render's free tier sleeps when idle; a cold start can take ~30-50 s.
  timeout: 45000,
  headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    // Requests cancelled on purpose (AbortController) are not failures - let callers ignore them.
    if (axios.isCancel(error)) return Promise.reject(error);

    if (error.response) {
      const { status, data } = error.response;
      const message = data?.message || `Request failed with status ${status}`;
      return Promise.reject(new ApiError(message, { status, fieldErrors: data?.fieldErrors ?? null }));
    }
    if (error.code === 'ECONNABORTED') {
      return Promise.reject(
        new ApiError('The server took too long to respond. It may be waking up - please try again in a moment.')
      );
    }
    return Promise.reject(
      new ApiError('Cannot reach the server. Check your internet connection and try again.')
    );
  }
);

/**
 * Pings the health endpoint. Used on page load to wake a sleeping Render instance
 * and to drive the "API online" indicator.
 */
export async function pingBackend() {
  await axios.get(`${API_ORIGIN}/actuator/health`, { timeout: 60000 });
}

export default apiClient;
