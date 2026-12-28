import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import SpotErrorsPage from '../pages/student/SpotErrorsPage';
import { examService } from '../services/examService';

vi.mock('../services/examService', () => ({
  examService: {
    listSpotErrors: vi.fn(),
  },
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

function renderWithProviders(ui) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>{ui}</MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('Drop 4: SpotErrorsPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders Spot the Errors hub, Golden Rules, and Tap Wrong Word game', async () => {
    examService.listSpotErrors.mockResolvedValue([
      {
        spot_error_id: 's1',
        slug: 'spot-articles-001',
        category: 'articles',
        order_index: 1,
        incorrect_sentence: 'Ms. Ramya is a M.P.',
        wrong_word: 'a',
        right_word: 'an',
        corrected_sentence: 'Ms. Ramya is an M.P.',
        explanation_ta: "'M' உயிர் ஒலி என்பதால் 'an'.",
        rule_tip: 'a → an',
        options: ['an', 'a', 'the', 'no article'],
      },
    ]);

    renderWithProviders(<SpotErrorsPage />);
    await waitFor(() => expect(screen.getByText('Articles')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: /Golden Rules/i }));
    expect(screen.getByText(/Golden Rules Cheat-Sheet/i)).toBeInTheDocument();

    await userEvent.click(screen.getAllByRole('button', { name: /1\. Tap & Fix/i })[0]);
    await userEvent.click(screen.getByRole('button', { name: 'a' }));
    expect(screen.getByText('Spot on!')).toBeInTheDocument();
    expect(screen.getByText('Ms. Ramya is an M.P.')).toBeInTheDocument();
  });
});
