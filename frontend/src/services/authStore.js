// Minimal token storage shared by the API client and auth provider.
const TOKEN_KEY = 'padikkalam_token_v1';
const listeners = new Set();
let tokenRefresher = null;
let authExpiredHandler = null;
let inFlightRefresh = null;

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

/** Check if a JWT looks expired (or expires within skewSeconds) without verifying signature. */
export function isTokenExpired(token, skewSeconds = 30) {
  if (!token || typeof token !== 'string') return true;
  const parts = token.split('.');
  if (parts.length !== 3) return false;
  try {
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const payload = JSON.parse(atob(padded));
    if (typeof payload?.exp !== 'number') return false;
    return payload.exp * 1000 <= Date.now() + skewSeconds * 1000;
  } catch {
    return false;
  }
}

export function registerTokenRefresher(fn) {
  tokenRefresher = typeof fn === 'function' ? fn : null;
}

export function registerAuthExpiredHandler(fn) {
  authExpiredHandler = typeof fn === 'function' ? fn : null;
}

/** Deduplicated token refresh (avoids parallel refresh storms when multiple queries fire). */
export async function refreshAccessToken() {
  if (!tokenRefresher) return null;
  if (inFlightRefresh) return inFlightRefresh;
  inFlightRefresh = Promise.resolve()
    .then(() => tokenRefresher())
    .then((fresh) => {
      if (fresh) setToken(fresh);
      return fresh || null;
    })
    .catch(() => null)
    .finally(() => {
      inFlightRefresh = null;
    });
  return inFlightRefresh;
}

export function notifyAuthExpired() {
  if (authExpiredHandler) {
    try {
      authExpiredHandler();
    } catch {
      // Ignore subscriber errors.
    }
  }
}

export const TOKEN_STORAGE_KEY = TOKEN_KEY;
