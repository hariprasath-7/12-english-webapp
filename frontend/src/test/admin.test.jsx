import { describe, it, expect } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp, ADMIN_PROFILE, callsTo } from './utils';

const TEXTBOOK = {
  id: 'tb-1',
  title: 'Syllabus Reader',
  subject: 'English',
  grade: '12',
  board: 'Tamil Nadu State Board',
  edition: '2026',
  description: null,
  original_filename: 'reader.pdf',
  file_size_bytes: 1024,
  checksum: 'abcdef1234567890abcdef1234567890abcdef1234567890abcdef1234567890',
  page_count: 5,
  status: 'processed',
  created_at: '2026-12-24T10:00:00Z',
  updated_at: '2026-12-24T10:00:00Z',
  chapter_count: 2,
  question_count: 4,
  published_question_count: 0,
  latest_job: {
    id: 'job-1',
    job_type: 'process_textbook',
    status: 'completed',
    progress: 100,
    attempts: 1,
    max_attempts: 2,
    created_at: '2026-12-24T10:00:00Z',
    completed_at: '2026-12-24T10:01:00Z',
  },
};

describe('Admin textbook upload', () => {
  it('validates the file, uploads a PDF and refreshes the textbook list', async () => {
    const user = userEvent.setup({ applyAccept: false });
    let textbooks = [];
    let uploadedForm = null;
    const { fetchMock } = renderApp({
      route: '/admin/textbooks',
      token: 'admin-token',
      profile: ADMIN_PROFILE,
      routes: [
        {
          method: 'GET',
          path: '/api/v1/admin/textbooks',
          response: () => textbooks,
        },
        {
          method: 'POST',
          path: '/api/v1/admin/textbooks',
          response: ({ body }) => {
            uploadedForm = body;
            textbooks = [TEXTBOOK];
            return {
              textbook: TEXTBOOK,
              job: {
                id: 'job-1',
                job_type: 'process_textbook',
                status: 'queued',
                progress: 0,
                attempts: 0,
                max_attempts: 2,
                created_at: '2026-12-24T10:00:00Z',
                completed_at: null,
              },
            };
          },
        },
      ],
    });

    expect(await screen.findByRole('heading', { name: /^textbooks$/i })).toBeInTheDocument();
    expect(await screen.findByText(/no textbooks yet/i)).toBeInTheDocument();

    // Missing file is caught client-side.
    await user.type(screen.getByLabelText(/textbook title/i), 'Syllabus Reader');
    await user.click(screen.getByRole('button', { name: /upload & start processing/i }));
    expect(await screen.findByText(/choose a pdf file/i)).toBeInTheDocument();
    expect(callsTo(fetchMock, 'POST', '/api/v1/admin/textbooks')).toHaveLength(0);

    // Non-PDF file is rejected.
    const textFile = new File(['hello'], 'notes.txt', { type: 'text/plain' });
    await user.upload(screen.getByLabelText(/pdf file/i), textFile);
    await user.click(screen.getByRole('button', { name: /upload & start processing/i }));
    expect(await screen.findByText(/only \.pdf files are accepted/i)).toBeInTheDocument();
    expect(callsTo(fetchMock, 'POST', '/api/v1/admin/textbooks')).toHaveLength(0);

    // Valid PDF upload succeeds.
    const pdfFile = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31])], 'reader.pdf', {
      type: 'application/pdf',
    });
    await user.upload(screen.getByLabelText(/pdf file/i), pdfFile);
    await user.type(screen.getByLabelText(/edition/i), '2026');
    await user.click(screen.getByRole('button', { name: /upload & start processing/i }));

    expect(await screen.findByText(/uploaded\. processing has started/i)).toBeInTheDocument();

    const uploads = callsTo(fetchMock, 'POST', '/api/v1/admin/textbooks');
    expect(uploads).toHaveLength(1);
    expect(uploadedForm).toBeInstanceOf(FormData);
    expect(uploadedForm.get('title')).toBe('Syllabus Reader');
    expect(uploadedForm.get('edition')).toBe('2026');
    expect(uploadedForm.get('file').name).toBe('reader.pdf');

    // The list refreshes and shows the new textbook.
    expect(await screen.findByText('Syllabus Reader')).toBeInTheDocument();
    expect((await screen.findAllByText(/processed/i)).length).toBeGreaterThan(0);
    expect(screen.getByText(/2 chapters/i)).toBeInTheDocument();
  });

  it('shows the upload error returned by the server', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/admin/textbooks',
      token: 'admin-token',
      profile: ADMIN_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/admin/textbooks', response: [] },
        {
          method: 'POST',
          path: '/api/v1/admin/textbooks',
          response: {
            __status: 409,
            body: {
              detail: 'This exact PDF has already been uploaded',
              code: 'conflict',
              errors: ['This exact PDF has already been uploaded'],
            },
          },
        },
      ],
    });

    await user.type(await screen.findByLabelText(/textbook title/i), 'Duplicate Book');
    const pdfFile = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46])], 'dup.pdf', { type: 'application/pdf' });
    await user.upload(screen.getByLabelText(/pdf file/i), pdfFile);
    await user.click(screen.getByRole('button', { name: /upload & start processing/i }));

    expect(await screen.findByText(/upload failed/i)).toBeInTheDocument();
    expect(screen.getAllByText(/this exact pdf has already been uploaded/i).length).toBeGreaterThan(0);
  });
});

describe('Admin job monitoring', () => {
  it('lists jobs and retries failed ones', async () => {
    const user = userEvent.setup();
    let jobStatus = 'failed';
    const { fetchMock } = renderApp({
      route: '/admin/jobs',
      token: 'admin-token',
      profile: ADMIN_PROFILE,
      routes: [
        {
          method: 'GET',
          path: '/api/v1/admin/jobs',
          response: () => [
            {
              id: 'job-9',
              job_type: 'generate_questions',
              status: jobStatus,
              progress: 10,
              attempts: 2,
              max_attempts: 2,
              processed_items: 0,
              total_items: 4,
              error_message: jobStatus === 'failed' ? 'AI_API_KEY is required' : null,
              result_summary: null,
              payload: null,
              textbook_id: null,
              chapter_id: 'c1',
              created_at: '2026-12-24T10:00:00Z',
              started_at: null,
              completed_at: null,
              updated_at: '2026-12-24T10:00:00Z',
            },
          ],
        },
        {
          method: 'POST',
          path: '/api/v1/admin/jobs/job-9/retry',
          response: () => {
            jobStatus = 'queued';
            return {
              id: 'job-9',
              job_type: 'generate_questions',
              status: 'queued',
              progress: 0,
              attempts: 0,
              max_attempts: 2,
              processed_items: 0,
              total_items: 4,
              created_at: '2026-12-24T10:00:00Z',
              updated_at: '2026-12-24T10:00:00Z',
            };
          },
        },
      ],
    });

    expect(await screen.findByText(/ai_api_key is required/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /retry job/i }));
    expect(await screen.findByText(/retry started/i)).toBeInTheDocument();
    await waitFor(() => expect(callsTo(fetchMock, 'POST', '/api/v1/admin/jobs/job-9/retry')).toHaveLength(1));
  });
});
