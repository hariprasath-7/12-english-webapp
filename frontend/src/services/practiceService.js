import { apiFetch } from './apiClient';

export const practiceService = {
  summary: () => apiFetch('/practice/summary'),
  listWords: ({ difficulty } = {}) => apiFetch('/practice/words', { params: { difficulty } }),
  getSynonymQuestion: ({ mode = 'choose', difficulty, excludeId } = {}) =>
    apiFetch('/practice/synonyms/question', {
      params: { mode, difficulty, exclude_id: excludeId },
    }),
  checkSynonymQuestion: (payload) => apiFetch('/practice/synonyms/check', { method: 'POST', body: payload }),
  getMatchRound: ({ difficulty } = {}) => apiFetch('/practice/synonyms/match', { params: { difficulty } }),
  checkMatchRound: (pairs) => apiFetch('/practice/synonyms/match/check', { method: 'POST', body: { pairs } }),
  getSpellingNext: ({ difficulty, onlyWrong = false, excludeId } = {}) =>
    apiFetch('/practice/spelling/next', {
      params: { difficulty, only_wrong: onlyWrong ? 'true' : 'false', exclude_id: excludeId },
    }),
  checkSpelling: (payload) => apiFetch('/practice/spelling/check', { method: 'POST', body: payload }),
};
