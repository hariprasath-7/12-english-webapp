import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import StudentLayout from '../layouts/StudentLayout';

vi.mock('../features/auth/AuthContext', () => ({
  useAuth: () => ({
    user: { full_name: 'Student Test', email: 'student@test.com', role: 'student' },
    logout: vi.fn(),
  }),
}));

vi.mock('../utils/tts', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, idleWarmupVoice: vi.fn() };
});

function LockHarness({ open }) {
  useBodyScrollLock(open);
  return <div>{open ? 'Locked' : 'Unlocked'}</div>;
}

describe('Issue #17: Mobile drawer background scroll lock', () => {
  it('locks html/body scroll with reference counting and restores when all locks close', () => {
    const scrollSpy = vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    const { rerender: r1, unmount: u1 } = render(<LockHarness open={true} />);
    expect(document.documentElement.style.overflow).toBe('hidden');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.body.style.position).toBe('fixed');

    const { unmount: u2 } = render(<LockHarness open={true} />);
    r1(<LockHarness open={false} />);
    // Still locked because second harness holds a lock
    expect(document.body.style.overflow).toBe('hidden');

    u2();
    expect(document.documentElement.style.overflow).toBe('');
    expect(document.body.style.overflow).toBe('');
    expect(document.body.style.position).toBe('');
    expect(scrollSpy).toHaveBeenCalled();
    u1();
    scrollSpy.mockRestore();
  });

  it('locks background scroll when Student mobile nav drawer & Exam bottom sheet open', async () => {
    const user = userEvent.setup();
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter initialEntries={['/one-marks']}>
          <Routes>
            <Route element={<StudentLayout />}>
              <Route path="/one-marks" element={<div>One-Marks Page</div>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

    // Open mobile slide-out nav drawer
    await user.click(screen.getByRole('button', { name: /Open navigation menu/i }));
    const navDialog = screen.getByRole('dialog', { name: /All divisions navigation/i });
    expect(navDialog.className).toContain('touch-none');
    expect(navDialog.className).toContain('overscroll-none');
    expect(document.body.style.overflow).toBe('hidden');
    expect(document.body.style.position).toBe('fixed');

    // Scrollable <nav> inside drawer has overscroll-contain
    const mobileNav = screen.getByRole('navigation', { name: /Mobile all divisions/i });
    expect(mobileNav.className).toContain('overscroll-contain');

    // Close nav drawer -> unlocks scroll
    await user.click(screen.getByRole('button', { name: /Close navigation menu/i }));
    expect(document.body.style.overflow).toBe('');

    // Open Exam bottom sheet -> locks scroll & caps height cleanly
    await user.click(screen.getByRole('button', { name: /^Exam$/i }));
    const examDialog = screen.getByRole('dialog', { name: /Exam Practice menu/i });
    expect(examDialog.className).toContain('overscroll-none');
    expect(examDialog.innerHTML).toContain('max-h-[85dvh]');
    expect(examDialog.innerHTML).toContain('overscroll-contain');
    expect(document.body.style.overflow).toBe('hidden');

    await user.click(screen.getByRole('button', { name: /Close Exam menu/i }));
    expect(document.body.style.overflow).toBe('');
  });
});
