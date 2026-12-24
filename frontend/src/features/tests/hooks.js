import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { testService } from '../../services/learningService';
import { queryKeys } from '../lessons/hooks';

export function useTests() {
  return useQuery({ queryKey: queryKeys.tests, queryFn: testService.list });
}

export function useTest(testId) {
  return useQuery({
    queryKey: queryKeys.test(testId),
    queryFn: () => testService.get(testId),
    enabled: Boolean(testId),
  });
}

export function useTestResult(testId, { enabled = true } = {}) {
  return useQuery({
    queryKey: queryKeys.testResult(testId),
    queryFn: () => testService.result(testId),
    enabled: Boolean(testId) && enabled,
    retry: false,
  });
}

export function useCreateTest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: testService.create,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.tests });
      queryClient.invalidateQueries({ queryKey: queryKeys.progress });
    },
  });
}

export function useSaveResponse(testId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ responseId, payload }) => testService.saveResponse(testId, responseId, payload),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.test(testId) });
    },
  });
}

export function useSubmitTest(testId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => testService.submit(testId),
    onSuccess: (result) => {
      queryClient.setQueryData(queryKeys.testResult(testId), result);
      queryClient.invalidateQueries({ queryKey: queryKeys.test(testId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.tests });
      queryClient.invalidateQueries({ queryKey: queryKeys.progress });
      queryClient.invalidateQueries({ queryKey: ['lessons'] });
    },
  });
}

export function useSelfAssess(testId) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ responseId, selfAssessment }) => testService.selfAssess(testId, responseId, selfAssessment),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.testResult(testId) });
      queryClient.invalidateQueries({ queryKey: queryKeys.progress });
      queryClient.invalidateQueries({ queryKey: queryKeys.tests });
    },
  });
}
