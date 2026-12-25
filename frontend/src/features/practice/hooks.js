import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { practiceService } from '../../services/practiceService';

export function usePracticeSummary() {
  return useQuery({
    queryKey: ['practice', 'summary'],
    queryFn: practiceService.summary,
  });
}

export function usePracticeLessons() {
  return useQuery({
    queryKey: ['practice', 'lessons'],
    queryFn: practiceService.listLessons,
  });
}

export function useMarkFlashcard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ wordId, status }) => practiceService.markFlashcard(wordId, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['practice', 'lessons'] });
      queryClient.invalidateQueries({ queryKey: ['practice', 'summary'] });
    },
  });
}

export function useSubmitSynonymTest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: practiceService.submitSynonymTest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['practice', 'lessons'] });
      queryClient.invalidateQueries({ queryKey: ['practice', 'summary'] });
    },
  });
}

export function useCheckSynonym() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: practiceService.checkSynonymQuestion,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['practice', 'summary'] }),
  });
}

export function useCheckMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: practiceService.checkMatchRound,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['practice', 'summary'] }),
  });
}

export function useCheckSpelling() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: practiceService.checkSpelling,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['practice', 'summary'] }),
  });
}
