import { vi } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import App from '../App';
import { setToken } from '../services/authStore';

export const STUDENT_PROFILE = {
  id: '11111111-1111-1111-1111-111111111111',
  email: 'student@example.com',
  full_name: 'Kavya',
  avatar_url: null,
  role: 'student',
  created_at: '2026-01-05T10:00:00Z',
};

export const ADMIN_PROFILE = {
  id: '22222222-2222-2222-2222-222222222222',
  email: 'admin@example.com',
  full_name: 'Admin Teacher',
  avatar_url: null,
  role: 'admin',
  created_at: '2026-01-05T10:00:00Z',
};

export const EMPTY_PROGRESS = {
  chapters_studied: 0,
  chapters_available: 0,
  questions_learned: 0,
  questions_needing_practice: 0,
  total_published_questions: 0,
  tests_completed: 0,
  tests_in_progress: 0,
  mcq_correct: 0,
  mcq_answered: 0,
  mcq_accuracy: null,
  fill_blank_correct: 0,
  fill_blank_answered: 0,
  fill_blank_accuracy: null,
  best_score: null,
  average_score: null,
  written_self_assessment: { got_it: 0, need_practice: 0 },
  chapter_progress: [],
  recent_activity: [],
  recent_tests: [],
};

export function json(data, status = 200) {
  return { __status: status, body: data };
}

/**
 * Install a fetch mock for the described routes.
 * Each route: { method?, path: string | RegExp, response: data | fn({url, method, body, options}) }
 */
export function mockApi(routes) {
  const fetchMock = vi.fn(async (input, options = {}) => {
    const url = new URL(String(input), 'http://localhost');
    const method = (options.method || 'GET').toUpperCase();
    const route = routes.find(
      (r) =>
        (!r.method || r.method.toUpperCase() === method) &&
        (typeof r.path === 'string' ? r.path === url.pathname : r.path.test(url.pathname)),
    );
    if (!route) {
      return new Response(JSON.stringify({ detail: `No mock for ${method} ${url.pathname}` }), {
        status: 404,
        headers: { 'Content-Type': 'application/json' },
      });
    }
    let body;
    if (typeof options.body === 'string') {
      try {
        body = JSON.parse(options.body);
      } catch {
        body = options.body;
      }
    } else {
      body = options.body;
    }
    const result =
      typeof route.response === 'function' ? await route.response({ url, method, body, options }) : route.response;
    const status = result?.__status ?? 200;
    const payload = result && Object.prototype.hasOwnProperty.call(result, '__status') ? result.body : result;
    return new Response(payload === undefined || payload === null ? null : JSON.stringify(payload), {
      status,
      headers: { 'Content-Type': 'application/json' },
    });
  });
  global.fetch = fetchMock;
  return fetchMock;
}

/**
 * Render the full app at a route with auth and baseline mocks.
 */
export function renderApp({
  route = '/',
  token = null,
  profile = STUDENT_PROFILE,
  routes = [],
  progress = EMPTY_PROGRESS,
  lessons = [],
} = {}) {
  window.localStorage.clear();
  setToken(token);

  const baseRoutes = [
    { method: 'GET', path: '/api/v1/auth/config', response: { dev_auth_enabled: true, supabase_configured: false } },
    ...(token ? [{ method: 'GET', path: '/api/v1/auth/me', response: profile }] : []),
    { method: 'GET', path: '/api/v1/progress', response: progress },
    { method: 'GET', path: '/api/v1/lessons', response: lessons },
    { method: 'GET', path: '/api/v1/tests', response: [] },
  ];

  const fetchMock = mockApi([...routes, ...baseRoutes]);
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, staleTime: 0 }, mutations: { retry: 0 } },
  });

  const utils = render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={[route]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { fetchMock, queryClient, ...utils };
}

export function callsTo(fetchMock, method, pathPrefix) {
  return fetchMock.mock.calls.filter(([input, options = {}]) => {
    const url = new URL(String(input), 'http://localhost');
    return (options.method || 'GET').toUpperCase() === method && url.pathname.startsWith(pathPrefix);
  });
}
