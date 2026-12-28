import { apiFetch } from './apiClient';

export const examService = {
  listParagraphs: () => apiFetch('/exam/paragraphs'),
  listPoetry: () => apiFetch('/exam/poetry'),
  listOneMarks: () => apiFetch('/exam/one-marks'),
  recordBatchAttempts: (attempts) => apiFetch('/exam/attempts/batch', { method: 'POST', body: { attempts } }),
};
