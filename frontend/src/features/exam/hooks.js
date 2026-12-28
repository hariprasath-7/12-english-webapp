import { useCallback } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';

import { examService } from '../../services/examService';

export function useExamParagraphs() {
  return useQuery({
    queryKey: ['exam', 'paragraphs'],
    queryFn: examService.listParagraphs,
    staleTime: 15 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
}

export function useInvalidateExamParagraphs() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['exam', 'paragraphs'] });
  }, [queryClient]);
}

export function usePoetryItems() {
  return useQuery({
    queryKey: ['exam', 'poetry'],
    queryFn: examService.listPoetry,
    staleTime: 15 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
}

export function useInvalidatePoetryItems() {
  const queryClient = useQueryClient();
  return useCallback(() => {
    queryClient.invalidateQueries({ queryKey: ['exam', 'poetry'] });
  }, [queryClient]);
}

export function useOneMarkItems() {
  return useQuery({
    queryKey: ['exam', 'one-marks'],
    queryFn: examService.listOneMarks,
    staleTime: 30 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
}

export function useProseQaItems() {
  return useQuery({
    queryKey: ['exam', 'prose-qa'],
    queryFn: examService.listProseQa,
    staleTime: 30 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
}

export function useGrammarItems() {
  return useQuery({
    queryKey: ['exam', 'grammar'],
    queryFn: examService.listGrammar,
    staleTime: 30 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
}

export function useSpotErrorItems() {
  return useQuery({
    queryKey: ['exam', 'spot-errors'],
    queryFn: examService.listSpotErrors,
    staleTime: 30 * 60 * 1000,
    gcTime: 24 * 60 * 60 * 1000,
  });
}
