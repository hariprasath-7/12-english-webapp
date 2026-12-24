import { apiFetch } from './apiClient';

export const lessonService = {
  list: () => apiFetch('/lessons'),
  detail: (chapterId) => apiFetch(`/lessons/${chapterId}`),
};

export const studyService = {
  questions: (chapterId) => apiFetch(`/study/${chapterId}/questions`),
  respondMcq: (questionId, optionId) =>
    apiFetch(`/study/questions/${questionId}/mcq-response`, {
      method: 'POST',
      body: { option_id: optionId },
    }),
  respondFillBlank: (questionId, answer) =>
    apiFetch(`/study/questions/${questionId}/fill-blank-response`, {
      method: 'POST',
      body: { answer },
    }),
  respondWritten: (questionId, selfAssessment) =>
    apiFetch(`/study/questions/${questionId}/written-response`, {
      method: 'POST',
      body: { self_assessment: selfAssessment || null },
    }),
};

export const testService = {
  create: (payload) => apiFetch('/tests', { method: 'POST', body: payload }),
  list: () => apiFetch('/tests'),
  get: (testId) => apiFetch(`/tests/${testId}`),
  saveResponse: (testId, responseId, payload) =>
    apiFetch(`/tests/${testId}/responses/${responseId}`, { method: 'PUT', body: payload }),
  submit: (testId) => apiFetch(`/tests/${testId}/submit`, { method: 'POST' }),
  result: (testId) => apiFetch(`/tests/${testId}/result`),
  selfAssess: (testId, responseId, selfAssessment) =>
    apiFetch(`/tests/${testId}/responses/${responseId}/self-assessment`, {
      method: 'PUT',
      body: { self_assessment: selfAssessment },
    }),
};

export const progressService = {
  overview: () => apiFetch('/progress'),
};
