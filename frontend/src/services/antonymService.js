import { apiFetch } from './apiClient';

export const antonymService = {
  listSets: () => apiFetch('/antonyms/sets'),
  listWords: ({ setNumber, onlyWeak } = {}) => {
    const params = new URLSearchParams();
    if (setNumber !== null && setNumber !== undefined) params.set('set_number', String(setNumber));
    if (onlyWeak) params.set('only_weak', 'true');
    const qs = params.toString();
    return apiFetch(`/antonyms/words${qs ? `?${qs}` : ''}`);
  },
  recordBatchAttempts: (attempts) => apiFetch('/antonyms/attempts/batch', { method: 'POST', body: { attempts } }),
};
