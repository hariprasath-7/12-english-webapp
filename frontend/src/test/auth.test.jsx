import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

vi.mock('../services/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

import { renderApp, STUDENT_PROFILE, ADMIN_PROFILE, callsTo, json } from './utils';

const LESSON = {
  id: 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa',
  chapter_number: 1,
  title: 'The Joy of Learning',
  description: 'A simple chapter about reading.',
  textbook_id: 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb',
  textbook_title: 'TN 12th English',
  start_page: 1,
  end_page: 10,
  question_counts: { mcq: 3, fill_blank: 1, written: 2, total: 6 },
  progress: { learned: 0, needs_practice: 0, learning: 0, total: 0 },
};

describe('Login flow and protected routes', () => {
  it('redirects unauthenticated visitors to the login page and explains missing sign-in config', async () => {
    renderApp({
      route: '/',
      routes: [
        {
          method: 'GET',
          path: '/api/v1/auth/config',
          response: { dev_auth_enabled: false, supabase_configured: false },
        },
      ],
    });
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
    expect(screen.getByText(/sign-in is not configured yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /continue with google/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/learn a little english today/i)).not.toBeInTheDocument();
  });

  it('does not show a Google button when only the backend Supabase config is present', async () => {
    renderApp({
      route: '/login',
      routes: [
        {
          method: 'GET',
          path: '/api/v1/auth/config',
          response: { dev_auth_enabled: false, supabase_configured: true },
        },
      ],
    });
    expect(await screen.findByText(/sign-in is not configured yet/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /continue with google/i })).not.toBeInTheDocument();
  });

  it('signs in with the local dev login form and opens Synonyms Practice', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderApp({
      route: '/',
      routes: [
        {
          method: 'POST',
          path: '/api/v1/auth/dev-login',
          response: ({ body }) => ({
            access_token: 'tok-123',
            token_type: 'bearer',
            user: { ...STUDENT_PROFILE, email: body.email, full_name: body.full_name || 'Student' },
          }),
        },
        { method: 'GET', path: '/api/v1/practice/lessons', response: [] },
        { method: 'GET', path: '/api/v1/practice/words', response: [] },
      ],
    });

    await user.type(await screen.findByLabelText(/^email/i), 'student@example.com');
    await user.type(screen.getByLabelText(/your name/i), 'Kavya');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));

    expect(await screen.findByRole('heading', { name: /synonyms \(pdf units 1–6\)/i })).toBeInTheDocument();
    expect(window.localStorage.getItem('padikkalam_token_v1')).toBe('tok-123');
    expect(callsTo(fetchMock, 'POST', '/api/v1/auth/dev-login')).toHaveLength(1);
  });

  it('shows a server error when dev login is rejected', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/login',
      routes: [
        {
          method: 'POST',
          path: '/api/v1/auth/dev-login',
          response: json({ detail: 'Development sign-in is disabled' }, 403),
        },
      ],
    });
    await user.type(await screen.findByLabelText(/^email/i), 'student@example.com');
    await user.click(screen.getByRole('button', { name: /^sign in$/i }));
    expect(await screen.findByText(/development sign-in is disabled/i)).toBeInTheDocument();
  });

  it('blocks students from the admin area', async () => {
    renderApp({
      route: '/admin',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/practice/lessons', response: [] },
        { method: 'GET', path: '/api/v1/practice/words', response: [] },
      ],
    });
    expect(await screen.findByRole('heading', { name: /synonyms \(pdf units 1–6\)/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /content dashboard/i })).not.toBeInTheDocument();
  });

  it('allows administrators to open the admin dashboard', async () => {
    renderApp({
      route: '/admin',
      token: 'admin-token',
      profile: ADMIN_PROFILE,
      routes: [
        {
          method: 'GET',
          path: '/api/v1/admin/dashboard',
          response: {
            textbooks_total: 2,
            textbooks_processing: 0,
            chapters_total: 5,
            chapters_published: 3,
            questions_total: 20,
            questions_pending_review: 4,
            questions_published: 12,
            jobs_running: 0,
            jobs_failed: 1,
            recent_jobs: [],
          },
        },
      ],
    });
    expect(await screen.findByRole('heading', { name: /content dashboard/i })).toBeInTheDocument();
    expect(screen.getByText('20')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /review queue/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /publishing/i }).length).toBeGreaterThan(0);
  });

  it('shows student navigation without Study Materials and opens Progress', async () => {
    renderApp({
      route: '/',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/practice/lessons', response: [] },
        { method: 'GET', path: '/api/v1/practice/words', response: [] },
      ],
    });

    expect(await screen.findByRole('heading', { name: /synonyms \(pdf units 1–6\)/i })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /synonyms/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /type synonym|type/i }).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('link', { name: /progress/i }).length).toBeGreaterThan(0);
    expect(screen.queryByRole('link', { name: /study materials|materials/i })).not.toBeInTheDocument();
  });

  it('shows the dashboard empty state when visiting /dashboard with no lessons', async () => {
    renderApp({ route: '/dashboard', token: 'student-token', profile: STUDENT_PROFILE, lessons: [] });
    expect(await screen.findByText(/no lessons published yet/i)).toBeInTheDocument();
  });

  it('still renders /lessons when visited directly', async () => {
    renderApp({ route: '/lessons', token: 'student-token', profile: STUDENT_PROFILE, lessons: [LESSON] });
    expect(await screen.findByRole('heading', { name: /your english lessons/i })).toBeInTheDocument();
    expect(await screen.findByText('The Joy of Learning')).toBeInTheDocument();
  });
});
