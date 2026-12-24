import { getToken } from './authStore';

export const API_BASE = (import.meta.env.VITE_API_URL || 'http://localhost:8000').replace(/\/+$/, '');

export class ApiError extends Error {
  constructor(message, status, errors = []) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.errors = errors;
  }
}

/**
 * Fetch wrapper for the FastAPI backend.
 * Attaches the bearer token, parses JSON, and normalises errors.
 */
export async function apiFetch(path, { method = 'GET', body, params, signal, headers = {} } = {}) {
  const url = new URL(`${API_BASE}/api/v1${path}`);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, String(value));
      }
    });
  }

  const token = getToken();
  const requestHeaders = { Accept: 'application/json', ...headers };
  if (token) requestHeaders.Authorization = `Bearer ${token}`;

  const options = { method, headers: requestHeaders, signal };
  if (body !== undefined && body !== null) {
    if (body instanceof FormData) {
      options.body = body;
    } else {
      requestHeaders['Content-Type'] = 'application/json';
      options.body = JSON.stringify(body);
    }
  }

  let response;
  try {
    response = await fetch(url.toString(), options);
  } catch (err) {
    if (err?.name === 'AbortError') throw err;
    throw new ApiError('Could not reach the server. Please check your connection and try again.', 0);
  }

  const text = await response.text();
  let data = null;
  if (text) {
    try {
      data = JSON.parse(text);
    } catch {
      data = null;
    }
  }

  if (!response.ok) {
    const message =
      (data && typeof data.detail === 'string' && data.detail) ||
      (response.status === 401
        ? 'Please sign in again to continue.'
        : response.status === 403
          ? 'You do not have permission to do that.'
          : 'Something went wrong. Please try again.');
    const errors = Array.isArray(data?.errors)
      ? data.errors.map((e) => (typeof e === 'string' ? e : e.message || JSON.stringify(e)))
      : [];
    throw new ApiError(message, response.status, errors);
  }

  return data;
}

export function getErrorMessage(error) {
  if (error instanceof ApiError) return error.message;
  if (error?.message) return error.message;
  return 'Something went wrong. Please try again.';
}
