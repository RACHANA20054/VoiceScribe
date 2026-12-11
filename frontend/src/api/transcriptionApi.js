import apiClient from './axiosClient.js';

/**
 * Thin wrappers around the REST endpoints. Components never build URLs themselves.
 */

/** POST /api/transcriptions */
export const createTranscription = (payload) =>
  apiClient.post('/transcriptions', payload).then((res) => res.data);

/**
 * GET /api/transcriptions
 * @param {{page?: number, size?: number, search?: string, language?: string}} params
 * @param {AbortSignal} [signal] lets the caller cancel stale requests
 */
export const listTranscriptions = ({ page = 0, size = 5, search, language } = {}, signal) =>
  apiClient
    .get('/transcriptions', {
      params: {
        page,
        size,
        // Empty filters are omitted rather than sent as blank query params.
        ...(search ? { search } : {}),
        ...(language ? { language } : {}),
      },
      signal,
    })
    .then((res) => res.data);

/** GET /api/transcriptions/{id} */
export const getTranscription = (id) =>
  apiClient.get(`/transcriptions/${id}`).then((res) => res.data);

/** PUT /api/transcriptions/{id} */
export const updateTranscription = (id, payload) =>
  apiClient.put(`/transcriptions/${id}`, payload).then((res) => res.data);

/** DELETE /api/transcriptions/{id} */
export const deleteTranscription = (id) =>
  apiClient.delete(`/transcriptions/${id}`).then(() => undefined);
