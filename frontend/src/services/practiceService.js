import { apiFetch } from './apiClient';

export const practiceService = {
  summary: () => apiFetch('/practice/summary'),
  listLessons: () => apiFetch('/practice/lessons'),
  listWords: ({ difficulty, lessonNumber, onlyWeak } = {}) =>
    apiFetch('/practice/words', {
      params: { difficulty, lesson_number: lessonNumber, only_weak: onlyWeak ? 'true' : undefined },
    }),
  markFlashcard: (word_id, status) => apiFetch('/practice/flashcard', { method: 'POST', body: { word_id, status } }),
  buildSynonymTest: ({ lessonNumber, count = 10, wordIds } = {}) =>
    apiFetch('/practice/synonyms/test', {
      method: 'POST',
      body: { lesson_number: lessonNumber ?? undefined, count, word_ids: wordIds },
    }),
  submitSynonymTest: (answers) => apiFetch('/practice/synonyms/test/submit', { method: 'POST', body: { answers } }),
  getSynonymQuestion: ({ mode = 'choose', difficulty, lessonNumber, excludeId } = {}) =>
    apiFetch('/practice/synonyms/question', {
      params: { mode, difficulty, lesson_number: lessonNumber, exclude_id: excludeId },
    }),
  checkSynonymQuestion: (payload) => apiFetch('/practice/synonyms/check', { method: 'POST', body: payload }),
  getMatchRound: ({ difficulty, lessonNumber, excludeIds } = {}) =>
    apiFetch('/practice/synonyms/match', {
      params: {
        difficulty,
        lesson_number: lessonNumber,
        exclude_ids: excludeIds?.length ? excludeIds.join(',') : undefined,
      },
    }),
  checkMatchRound: (pairs) => apiFetch('/practice/synonyms/match/check', { method: 'POST', body: { pairs } }),
  getSpellingSet: ({ difficulty, lessonNumber, onlyWrong = false, count = 5, excludeIds } = {}) =>
    apiFetch('/practice/spelling/set', {
      params: {
        difficulty,
        lesson_number: lessonNumber,
        only_wrong: onlyWrong ? 'true' : 'false',
        count,
        exclude_ids: excludeIds?.length ? excludeIds.join(',') : undefined,
      },
    }),
  getSpellingNext: ({ difficulty, lessonNumber, onlyWrong = false, excludeId } = {}) =>
    apiFetch('/practice/spelling/next', {
      params: {
        difficulty,
        lesson_number: lessonNumber,
        only_wrong: onlyWrong ? 'true' : 'false',
        exclude_id: excludeId,
      },
    }),
  checkSpelling: (payload) => apiFetch('/practice/spelling/check', { method: 'POST', body: payload }),
  recordAttemptsBatch: (attempts) => apiFetch('/practice/attempts/batch', { method: 'POST', body: { attempts } }),
};
