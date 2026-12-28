import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import HomePage from '../pages/student/HomePage';
import WritingGuidesPage from '../pages/student/WritingGuidesPage';

vi.mock('../features/auth/AuthContext', () => ({
  useAuth: () => ({ user: { full_name: 'Kavya Devi', email: 'kavya@example.com', role: 'student' } }),
}));

vi.mock('../utils/tts', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    getSavedAutoPlay: () => false,
    getSavedVoiceName: () => 'en-IN-NeerjaNeural',
    getSavedVoiceSpeed: () => 1,
    setSavedAutoPlay: vi.fn(),
    setSavedVoiceName: vi.fn(),
    setSavedVoiceSpeed: vi.fn(),
    speakAnswerThenTamil: vi.fn(),
    speakText: vi.fn(),
    speakTextAsync: vi.fn(() => Promise.resolve()),
    stopSpeaking: vi.fn(),
    getAvailableIndianVoices: () => [],
  };
});

describe('Drop 5: HomePage & WritingGuidesPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders Today’s Plan and counts Hard items from localStorage', () => {
    localStorage.setItem('padikkalam_spot_errors_v1', JSON.stringify({ mastered: ['a'], hard: ['b', 'c'] }));
    render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Hi Kavya! Ready to learn\?/i)).toBeInTheDocument();
    expect(screen.getByText('2 to revise')).toBeInTheDocument();
    expect(screen.getByText(/Today's 3 Easy Steps/i)).toBeInTheDocument();
  });

  it('renders Writing Guides and switches between Proverbs, Process, and Letters', async () => {
    render(
      <MemoryRouter>
        <WritingGuidesPage />
      </MemoryRouter>,
    );
    expect(screen.getByText('Never look a gift horse in the mouth.')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Process Order/i }));
    expect(screen.getByRole('heading', { name: 'Preparation of Apple Juice' })).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: /Letters & Bio-Data/i }));
    expect(screen.getByText('Bio-Data Format')).toBeInTheDocument();
  });
});
