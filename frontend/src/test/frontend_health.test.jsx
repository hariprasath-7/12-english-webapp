import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';

vi.mock('../services/supabase', () => ({
  isSupabaseConfigured: false,
  supabase: null,
}));

import { renderApp, STUDENT_PROFILE, ADMIN_PROFILE } from './utils';

const MOCK_ADMIN_DASHBOARD = {
  students_total: 1,
  students_active: 1,
  vocabulary_published: 10,
  antonyms_published: 5,
  paragraphs_published: 3,
  poetry_published: 2,
  one_marks_published: 15,
  prose_qa_published: 4,
  grammar_published: 6,
  spot_errors_published: 8,
  textbooks_total: 1,
  textbooks_processing: 0,
  chapters_total: 2,
  chapters_published: 1,
  questions_total: 12,
  questions_pending_review: 2,
  questions_published: 10,
  jobs_running: 0,
  jobs_failed: 0,
  recent_jobs: [],
};

describe('Frontend health and routing smoke suite', () => {
  it('redirects unauthenticated visitors on "/" and protected routes to /login', async () => {
    renderApp({ route: '/' });
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('redirects unauthenticated visitors on protected student pages to /login', async () => {
    renderApp({ route: '/one-marks' });
    expect(await screen.findByRole('heading', { name: /welcome back/i })).toBeInTheDocument();
  });

  it('mounts the Student Home view when an authenticated student visits "/"', async () => {
    renderApp({
      route: '/',
      token: 'student-token',
      profile: STUDENT_PROFILE,
    });
    expect(await screen.findByRole('heading', { name: /hi kavya! ready to learn\?/i })).toBeInTheDocument();
    expect(screen.getByText(/today's 3 easy steps/i)).toBeInTheDocument();
  });

  it('redirects an authenticated student away from guest-only /login to /home', async () => {
    renderApp({
      route: '/login',
      token: 'student-token',
      profile: STUDENT_PROFILE,
    });
    expect(await screen.findByRole('heading', { name: /hi kavya! ready to learn\?/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /welcome back/i })).not.toBeInTheDocument();
  });

  it('blocks student accounts from accessing /admin via RequireAdmin guard', async () => {
    renderApp({
      route: '/admin',
      token: 'student-token',
      profile: STUDENT_PROFILE,
    });
    expect(await screen.findByRole('heading', { name: /hi kavya! ready to learn\?/i })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: /content dashboard/i })).not.toBeInTheDocument();
  });

  it('mounts the Admin Dashboard for admin accounts and redirects admin /login to /admin', async () => {
    renderApp({
      route: '/login',
      token: 'admin-token',
      profile: ADMIN_PROFILE,
      routes: [{ method: 'GET', path: '/api/v1/admin/dashboard', response: MOCK_ADMIN_DASHBOARD }],
    });
    expect(await screen.findByRole('heading', { name: /content dashboard/i })).toBeInTheDocument();
  });

  it('renders the 404 NotFoundPage fallback with a link back home for unknown routes', async () => {
    renderApp({
      route: '/this-route-does-not-exist',
      token: 'student-token',
      profile: STUDENT_PROFILE,
    });
    expect(await screen.findByRole('heading', { name: /this page could not be found/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /back to home/i })).toHaveAttribute('href', '/');
  });
});
