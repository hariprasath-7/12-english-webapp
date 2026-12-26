import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { practiceService } from '../../services/practiceService';

export function usePracticeSummary() {
  return useQuery({
    queryKey: ['practice', 'summary'],
    queryFn: practiceService.summary,
    staleTime: 5 * 60_000,
  });
}

export function usePracticeLessons() {
  return useQuery({
    queryKey: ['practice', 'lessons'],
    queryFn: practiceService.listLessons,
    staleTime: 5 * 60_000,
  });
}

export function usePracticeWords() {
  return useQuery({
    queryKey: ['practice', 'words', 'all'],
    queryFn: () => practiceService.listWords(),
    staleTime: 30 * 60_000,
  });
}

export function useInvalidatePracticeStats() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['practice', 'lessons'] });
    queryClient.invalidateQueries({ queryKey: ['practice', 'summary'] });
  };
}

export function useMarkFlashcard() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ wordId, status }) => practiceService.markFlashcard(wordId, status),
    onSuccess: (_data, { wordId, status }) => {
      queryClient.setQueryData(['practice', 'words', 'all'], (prev) =>
        Array.isArray(prev) ? prev.map((w) => (w.word_id === wordId ? { ...w, latest_status: status } : w)) : prev,
      );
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
  return useMutation({
    mutationFn: practiceService.checkSynonymQuestion,
  });
}

export function useCheckMatch() {
  return useMutation({
    mutationFn: practiceService.checkMatchRound,
  });
}

export function useCheckSpelling() {
  return useMutation({
    mutationFn: practiceService.checkSpelling,
  });
}
