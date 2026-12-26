/** Zero-dependency localStorage persistence for React Query (instant 0ms reloads). */

const CACHE_KEY = 'padikkalam_rq_cache_v1';
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours
const ALLOWED_ROOTS = new Set(['practice', 'antonyms', 'exam', 'lessons', 'progress', 'admin']);

function shouldPersist(queryKey) {
  return Array.isArray(queryKey) && ALLOWED_ROOTS.has(queryKey[0]);
}

export function hydrateQueryCache(queryClient) {
  if (typeof window === 'undefined') return;
  try {
    const raw = window.localStorage.getItem(CACHE_KEY);
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return;
    const now = Date.now();
    for (const entry of Object.values(parsed)) {
      if (!entry || !Array.isArray(entry.queryKey) || !shouldPersist(entry.queryKey)) continue;
      if (now - (entry.updatedAt || 0) > MAX_AGE_MS) continue;
      if (entry.data === undefined) continue;
      queryClient.setQueryData(entry.queryKey, entry.data, { updatedAt: entry.updatedAt });
    }
  } catch {
    // Ignore corrupted storage.
  }
}

export function bindQueryCachePersistence(queryClient) {
  if (typeof window === 'undefined') return () => {};
  let timer = null;

  const save = () => {
    try {
      const payload = {};
      for (const query of queryClient.getQueryCache().getAll()) {
        if (!shouldPersist(query.queryKey)) continue;
        if (query.state.status !== 'success' || query.state.data === undefined) continue;
        payload[query.queryHash] = {
          queryKey: query.queryKey,
          data: query.state.data,
          updatedAt: query.state.dataUpdatedAt || Date.now(),
        };
      }
      window.localStorage.setItem(CACHE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota or private-mode errors.
    }
  };

  const unsubscribe = queryClient.getQueryCache().subscribe((event) => {
    if (!event?.query || !shouldPersist(event.query.queryKey)) return;
    if (event.type !== 'updated' && event.type !== 'added') return;
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      save();
    }, 400);
  });

  return () => {
    if (timer) clearTimeout(timer);
    unsubscribe();
  };
}

export function clearPersistedQueryCache() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(CACHE_KEY);
  } catch {
    // Ignore storage errors.
  }
}
