import { useQuery } from '@tanstack/react-query';
import { progressService } from '../../services/learningService';
import { queryKeys } from '../lessons/hooks';

export function useProgress() {
  return useQuery({ queryKey: queryKeys.progress, queryFn: progressService.overview });
}
