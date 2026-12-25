import { apiFetch } from './apiClient';

export const adminService = {
  dashboard: () => apiFetch('/admin/dashboard'),

  // Textbooks & jobs
  listTextbooks: () => apiFetch('/admin/textbooks'),
  getTextbook: (id) => apiFetch(`/admin/textbooks/${id}`),
  uploadTextbook: (formData) => apiFetch('/admin/textbooks', { method: 'POST', body: formData }),
  deleteTextbook: (id) => apiFetch(`/admin/textbooks/${id}`, { method: 'DELETE' }),
  reprocessTextbook: (id) => apiFetch(`/admin/textbooks/${id}/reprocess`, { method: 'POST' }),
  listJobs: (params) => apiFetch('/admin/jobs', { params }),
  getJob: (id) => apiFetch(`/admin/jobs/${id}`),
  retryJob: (id) => apiFetch(`/admin/jobs/${id}/retry`, { method: 'POST' }),

  // Chapters & content
  listChapters: (params) => apiFetch('/admin/chapters', { params }),
  getChapter: (id) => apiFetch(`/admin/chapters/${id}`),
  createChapter: (payload) => apiFetch('/admin/chapters', { method: 'POST', body: payload }),
  updateChapter: (id, payload) => apiFetch(`/admin/chapters/${id}`, { method: 'PATCH', body: payload }),
  deleteChapter: (id) => apiFetch(`/admin/chapters/${id}`, { method: 'DELETE' }),
  createContent: (chapterId, payload) =>
    apiFetch(`/admin/chapters/${chapterId}/content`, { method: 'POST', body: payload }),
  updateContent: (contentId, payload) => apiFetch(`/admin/content/${contentId}`, { method: 'PATCH', body: payload }),
  deleteContent: (contentId) => apiFetch(`/admin/content/${contentId}`, { method: 'DELETE' }),
  generateQuestions: (chapterId, payload) =>
    apiFetch(`/admin/chapters/${chapterId}/generate-questions`, { method: 'POST', body: payload }),

  // Questions & publishing
  listQuestions: (params) => apiFetch('/admin/questions', { params }),
  getQuestion: (id) => apiFetch(`/admin/questions/${id}`),
  createQuestion: (payload) => apiFetch('/admin/questions', { method: 'POST', body: payload }),
  updateQuestion: (id, payload) => apiFetch(`/admin/questions/${id}`, { method: 'PATCH', body: payload }),
  deleteQuestion: (id) => apiFetch(`/admin/questions/${id}`, { method: 'DELETE' }),
  questionAction: (id, action) => apiFetch(`/admin/questions/${id}/status`, { method: 'POST', body: { action } }),

  // Students
  listStudents: (params) => apiFetch('/admin/students', { params }),
  getStudent: (id) => apiFetch(`/admin/students/${id}`),
  preRegisterStudent: (payload) => apiFetch('/admin/students/pre-register', { method: 'POST', body: payload }),
  deletePreRegistered: (id) => apiFetch(`/admin/students/pre-register/${id}`, { method: 'DELETE' }),
  updateStudentStatus: (id, is_active) =>
    apiFetch(`/admin/students/${id}/status`, { method: 'PATCH', body: { is_active } }),
  deleteStudent: (id) => apiFetch(`/admin/students/${id}`, { method: 'DELETE' }),

  // Vocabulary
  listVocabulary: (params) => apiFetch('/admin/vocabulary', { params }),
  createVocabulary: (payload) => apiFetch('/admin/vocabulary', { method: 'POST', body: payload }),
  updateVocabulary: (id, payload) => apiFetch(`/admin/vocabulary/${id}`, { method: 'PATCH', body: payload }),
  updateVocabularyStatus: (id, status) =>
    apiFetch(`/admin/vocabulary/${id}/status`, { method: 'POST', body: { status } }),
  deleteVocabulary: (id) => apiFetch(`/admin/vocabulary/${id}`, { method: 'DELETE' }),
};
