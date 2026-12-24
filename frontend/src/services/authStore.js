// Minimal token storage shared by the API client and auth provider.
const TOKEN_KEY = 'padikkalam_token_v1';
const listeners = new Set();

export function getToken() {
  try {
    return window.localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token) {
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    // Storage may be unavailable (private mode). The in-memory value is still not tracked.
  }
  listeners.forEach((listener) => listener(token || null));
}

export function clearToken() {
  setToken(null);
}

export function subscribeToken(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const TOKEN_STORAGE_KEY = TOKEN_KEY;
