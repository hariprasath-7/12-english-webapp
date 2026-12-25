import { describe, it, expect } from 'vitest';
import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp, ADMIN_PROFILE, callsTo } from './utils';

describe('Phase 1 Admin: Students and Vocabulary', () => {
  it('renders students list and allows pre-adding a student email', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderApp({
      route: '/admin/students',
      token: 'admin-token',
      profile: ADMIN_PROFILE,
      routes: [
        {
          method: 'GET',
          path: '/api/v1/admin/students',
          response: {
            students: [
              {
                id: '11111111-1111-1111-1111-111111111111',
                email: 'student@example.com',
                full_name: 'Kavya',
                is_active: true,
                created_at: '2026-12-25T00:00:00Z',
                tests_completed: 2,
                avg_objective_percent: 85,
                vocab_attempts: 10,
                vocab_accuracy_percent: 80,
              },
            ],
            pre_registered: [],
            total_students: 1,
            active_students: 1,
          },
        },
        {
          method: 'POST',
          path: '/api/v1/admin/students/pre-register',
          response: ({ body }) => ({
            id: '22222222-2222-2222-2222-222222222222',
            email: body.email,
            full_name: body.full_name || null,
            is_active: true,
            linked_profile_id: null,
            created_at: '2026-12-25T00:00:00Z',
          }),
        },
      ],
    });

    expect(await screen.findByText('Kavya')).toBeInTheDocument();
    expect(screen.getByText('student@example.com')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add student/i }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/student email/i), 'arun@gmail.com');
    await user.type(within(dialog).getByLabelText(/student name/i), 'Arun');
    await user.click(within(dialog).getByRole('button', { name: /^add student$/i }));

    expect(await screen.findByText(/student email added/i)).toBeInTheDocument();
    expect(callsTo(fetchMock, 'POST', '/api/v1/admin/students/pre-register')).toHaveLength(1);
  });

  it('renders vocabulary words and submits a new word', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderApp({
      route: '/admin/vocabulary',
      token: 'admin-token',
      profile: ADMIN_PROFILE,
      routes: [
        {
          method: 'GET',
          path: '/api/v1/admin/chapters',
          response: [],
        },
        {
          method: 'GET',
          path: '/api/v1/admin/vocabulary',
          response: {
            items: [
              {
                id: '33333333-3333-3333-3333-333333333333',
                word: 'Vacation',
                meaning_en: 'A period spent away from work or school',
                meaning_ta: 'விடுமுறை',
                synonyms: ['Holiday', 'Break'],
                example_sentence: 'We went on vacation.',
                difficulty: 'easy',
                chapter_id: null,
                chapter_title: null,
                status: 'published',
                publish_errors: [],
                created_at: '2026-12-25T00:00:00Z',
                updated_at: '2026-12-25T00:00:00Z',
              },
            ],
            total: 1,
            published_count: 1,
            draft_count: 0,
          },
        },
        {
          method: 'POST',
          path: '/api/v1/admin/vocabulary',
          response: ({ body }) => ({
            id: '44444444-4444-4444-4444-444444444444',
            ...body,
            chapter_title: null,
            publish_errors: [],
            created_at: '2026-12-25T00:00:00Z',
            updated_at: '2026-12-25T00:00:00Z',
          }),
        },
      ],
    });

    expect(await screen.findByText('Vacation')).toBeInTheDocument();
    expect(screen.getByText('விடுமுறை')).toBeInTheDocument();
    expect(screen.getByText(/add at least 4 published words/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /add word/i }));
    const dialog = screen.getByRole('dialog');
    await user.type(within(dialog).getByLabelText(/^word/i), 'Brave');
    await user.type(within(dialog).getByLabelText(/simple english meaning/i), 'Not afraid of danger');
    await user.type(within(dialog).getByLabelText(/simple tamil meaning/i), 'தைரியமான');
    await user.type(within(dialog).getByLabelText(/synonyms/i), 'Courageous, Bold');
    await user.click(within(dialog).getByRole('button', { name: /^add word$/i }));

    expect(await screen.findByText(/added "brave"/i)).toBeInTheDocument();
    expect(callsTo(fetchMock, 'POST', '/api/v1/admin/vocabulary')).toHaveLength(1);
  });
});
