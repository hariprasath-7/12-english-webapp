import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { practiceService } from '../../services/practiceService';

export function usePracticeSummary() {
  return useQuery({
    queryKey: ['practice', 'summary'],
    queryFn: practiceService.summary,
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
