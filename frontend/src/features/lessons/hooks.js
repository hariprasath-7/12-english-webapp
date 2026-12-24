import { useQuery, useQueryClient } from '@tanstack/react-query';
import { lessonService, studyService } from '../../services/learningService';

export const queryKeys = {
  lessons: ['lessons'],
  lesson: (id) => ['lessons', id],
  studyQuestions: (id) => ['study-questions', id],
  tests: ['tests'],
  test: (id) => ['test', id],
  testResult: (id) => ['test-result', id],
  progress: ['progress'],
};

export function useLessons() {
  return useQuery({ queryKey: queryKeys.lessons, queryFn: lessonService.list });
}

export function useLesson(chapterId) {
  return useQuery({
    queryKey: queryKeys.lesson(chapterId),
    queryFn: () => lessonService.detail(chapterId),
    enabled: Boolean(chapterId),
  });
}

export function useStudyQuestions(chapterId) {
  return useQuery({
    queryKey: queryKeys.studyQuestions(chapterId),
    queryFn: () => studyService.questions(chapterId),
    enabled: Boolean(chapterId),
  });
}

export function useInvalidateLearning() {
  const queryClient = useQueryClient();
  return () => {
    queryClient.invalidateQueries({ queryKey: ['lessons'] });
    queryClient.invalidateQueries({ queryKey: ['progress'] });
    queryClient.invalidateQueries({ queryKey: ['tests'] });
  };
}
