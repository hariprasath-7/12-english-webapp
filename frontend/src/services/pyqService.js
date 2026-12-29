import { apiFetch } from './apiClient';

export const pyqService = {
  listPapers: () => apiFetch('/pyq/papers'),
  getPaper: (slug) => apiFetch(`/pyq/papers/${slug}`),
  createOrResumeAttempt: (paperSlug, mode = 'exam', resume = true) =>
    apiFetch('/pyq/attempts', {
      method: 'POST',
      body: { paper_slug: paperSlug, mode, resume },
    }),
  getAttempt: (attemptId) => apiFetch(`/pyq/attempts/${attemptId}`),
  updateAttempt: (attemptId, payload) =>
    apiFetch(`/pyq/attempts/${attemptId}`, {
      method: 'PATCH',
      body: payload,
    }),
  submitAttempt: (attemptId, payload) =>
    apiFetch(`/pyq/attempts/${attemptId}/submit`, {
      method: 'POST',
      body: payload,
    }),
};
