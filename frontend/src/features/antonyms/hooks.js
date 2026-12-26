import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { antonymService } from '../../services/antonymService';

export function useAntonymSets() {
  return useQuery({
    queryKey: ['antonyms', 'sets'],
    queryFn: antonymService.listSets,
    staleTime: 5 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
}

export function useAntonymWords() {
  return useQuery({
    queryKey: ['antonyms', 'words', 'all'],
    queryFn: () => antonymService.listWords(),
    staleTime: 30 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
}

export function useInvalidateAntonymStats() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['antonyms', 'sets'] });
  }, [queryClient]);
}
