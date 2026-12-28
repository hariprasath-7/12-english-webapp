import { apiFetch } from './apiClient';

export const examService = {
  listParagraphs: () => apiFetch('/exam/paragraphs'),
  listPoetry: () => apiFetch('/exam/poetry'),
  listOneMarks: () => apiFetch('/exam/one-marks'),
  listProseQa: () => apiFetch('/exam/prose-qa'),
  listGrammar: () => apiFetch('/exam/grammar'),
  listSpotErrors: () => apiFetch('/exam/spot-errors'),
  recordBatchAttempts: (attempts) => apiFetch('/exam/attempts/batch', { method: 'POST', body: { attempts } }),
};
