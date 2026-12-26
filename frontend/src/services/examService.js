import { apiFetch } from './apiClient';

export const examService = {
  listParagraphs: () => apiFetch('/exam/paragraphs'),
  recordBatchAttempts: (attempts) => apiFetch('/exam/attempts/batch', { method: 'POST', body: { attempts } }),
};
