import { useMutation, useQueryClient } from '@tanstack/react-query';
import { studyService } from '../../services/learningService';

function invalidateProgress(queryClient) {
  queryClient.invalidateQueries({ queryKey: ['progress'] });
  queryClient.invalidateQueries({ queryKey: ['lessons'] });
}

export function useMcqResponse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ questionId, optionId }) => studyService.respondMcq(questionId, optionId),
    onSuccess: () => invalidateProgress(queryClient),
  });
}

export function useFillBlankResponse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ questionId, answer }) => studyService.respondFillBlank(questionId, answer),
    onSuccess: () => invalidateProgress(queryClient),
  });
}

export function useWrittenResponse() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ questionId, selfAssessment }) => studyService.respondWritten(questionId, selfAssessment),
    onSuccess: () => invalidateProgress(queryClient),
  });
}
