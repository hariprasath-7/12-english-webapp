import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminService } from '../../services/adminService';

const keys = {
  dashboard: ['admin', 'dashboard'],
  textbooks: ['admin', 'textbooks'],
  jobs: (params) => ['admin', 'jobs', params || {}],
  chapters: (params) => ['admin', 'chapters', params || {}],
  chapter: (id) => ['admin', 'chapter', id],
  questions: (params) => ['admin', 'questions', params || {}],
  question: (id) => ['admin', 'question', id],
};

function invalidateAdmin(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['admin'] });
}

// ---- Dashboard ----
export function useAdminDashboard() {
  return useQuery({
    queryKey: keys.dashboard,
    queryFn: adminService.dashboard,
    staleTime: 60_000,
    gcTime: 24 * 60 * 60 * 1000,
  });
}

// ---- Textbooks ----
export function useAdminTextbooks() {
  return useQuery({
    queryKey: keys.textbooks,
    queryFn: adminService.listTextbooks,
    refetchInterval: (query) => {
      const data = query.state.data;
      if (Array.isArray(data) && data.some((t) => t.status === 'processing' || t.status === 'uploaded')) {
        return 2500;
      }
      return false;
    },
  });
}

export function useUploadTextbook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminService.uploadTextbook,
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

export function useDeleteTextbook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminService.deleteTextbook,
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

export function useReprocessTextbook() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminService.reprocessTextbook,
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

// ---- Jobs ----
export function useAdminJobs(params) {
  return useQuery({
    queryKey: keys.jobs(params),
    queryFn: () => adminService.listJobs(params),
    refetchInterval: (query) => {
      const data = query.state.data;
      if (Array.isArray(data) && data.some((j) => j.status === 'queued' || j.status === 'running')) {
        return 2500;
      }
      return false;
    },
  });
}

export function useRetryJob() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: adminService.retryJob,
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

// ---- Chapters ----
export function useAdminChapters(params) {
  return useQuery({ queryKey: keys.chapters(params), queryFn: () => adminService.listChapters(params) });
}

export function useAdminChapter(chapterId) {
  return useQuery({
    queryKey: keys.chapter(chapterId),
    queryFn: () => adminService.getChapter(chapterId),
    enabled: Boolean(chapterId),
  });
}

export function useCreateChapter() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: adminService.createChapter, onSuccess: () => invalidateAdmin(queryClient) });
}

export function useUpdateChapter() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => adminService.updateChapter(id, payload),
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

export function useDeleteChapter() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: adminService.deleteChapter, onSuccess: () => invalidateAdmin(queryClient) });
}

export function useCreateContent(chapterId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (payload) => adminService.createContent(chapterId, payload),
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

export function useUpdateContent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => adminService.updateContent(id, payload),
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

export function useDeleteContent() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: adminService.deleteContent, onSuccess: () => invalidateAdmin(queryClient) });
}

export function useGenerateQuestions() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ chapterId, payload }) => adminService.generateQuestions(chapterId, payload),
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

// ---- Questions ----
export function useAdminQuestions(params) {
  return useQuery({
    queryKey: keys.questions(params),
    queryFn: () => adminService.listQuestions(params),
    placeholderData: (previous) => previous,
  });
}

export function useAdminQuestion(questionId) {
  return useQuery({
    queryKey: keys.question(questionId),
    queryFn: () => adminService.getQuestion(questionId),
    enabled: Boolean(questionId) && questionId !== 'new',
  });
}

export function useCreateQuestion() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: adminService.createQuestion, onSuccess: () => invalidateAdmin(queryClient) });
}

export function useUpdateQuestion() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => adminService.updateQuestion(id, payload),
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

export function useDeleteQuestion() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: adminService.deleteQuestion, onSuccess: () => invalidateAdmin(queryClient) });
}

export function useQuestionAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, action }) => adminService.questionAction(id, action),
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

// ---- Students ----
export function useAdminStudents(params) {
  return useQuery({
    queryKey: ['admin', 'students', params || {}],
    queryFn: () => adminService.listStudents(params),
    placeholderData: (previous) => previous,
  });
}

export function useAdminStudent(studentId) {
  return useQuery({
    queryKey: ['admin', 'student', studentId],
    queryFn: () => adminService.getStudent(studentId),
    enabled: Boolean(studentId),
  });
}

export function usePreRegisterStudent() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: adminService.preRegisterStudent, onSuccess: () => invalidateAdmin(queryClient) });
}

export function useDeletePreRegistered() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: adminService.deletePreRegistered, onSuccess: () => invalidateAdmin(queryClient) });
}

export function useUpdateStudentStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, is_active }) => adminService.updateStudentStatus(id, is_active),
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

export function useDeleteStudent() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: adminService.deleteStudent, onSuccess: () => invalidateAdmin(queryClient) });
}

// ---- Vocabulary ----
export function useAdminVocabulary(params) {
  return useQuery({
    queryKey: ['admin', 'vocabulary', params || {}],
    queryFn: () => adminService.listVocabulary(params),
    placeholderData: (previous) => previous,
  });
}

export function useCreateVocabulary() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: adminService.createVocabulary, onSuccess: () => invalidateAdmin(queryClient) });
}

export function useUpdateVocabulary() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }) => adminService.updateVocabulary(id, payload),
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

export function useUpdateVocabularyStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }) => adminService.updateVocabularyStatus(id, status),
    onSuccess: () => invalidateAdmin(queryClient),
  });
}

export function useDeleteVocabulary() {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: adminService.deleteVocabulary, onSuccess: () => invalidateAdmin(queryClient) });
}
