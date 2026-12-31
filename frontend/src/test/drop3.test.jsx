import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import ProseQaPage from '../pages/student/ProseQaPage';
import GrammarPage from '../pages/student/GrammarPage';
import { examService } from '../services/examService';

vi.mock('../services/examService', () => ({
  examService: {
    listParagraphs: vi.fn(),
    listPoetry: vi.fn(),
    listOneMarks: vi.fn(),
    listProseQa: vi.fn(),
    listGrammar: vi.fn(),
    recordBatchAttempts: vi.fn(),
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

describe('Drop 3: ProseQaPage & GrammarPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('renders Prose Q&A hub and opens Unit 1 Study Card with keywords', async () => {
    examService.listProseQa.mockResolvedValue([
      {
        prose_qa_id: 'p1',
        slug: 'prose-u1-q01',
        unit_number: 1,
        unit_title: 'Two Gentlemen of Verona',
        author: 'A. J. Cronin',
        order_index: 1,
        question: 'Who did the narrator meet at the outskirts of Verona?',
        answer: 'The narrator met the brothers Nicola and Jacopo.',
        answer_ta: 'வெரோனா நகரின் புறநகரில் நிக்கோலா மற்றும் ஜாக்கோபோவைச் சந்தித்தார்.',
        keywords: ['Nicola', 'Jacopo'],
        options: [
          'The narrator met the brothers Nicola and Jacopo.',
          'Lucia was in the hospital.',
          'He bought a chair.',
          'Tea is good.',
        ],
      },
    ]);

    renderWithProviders(<ProseQaPage />);
    await waitFor(() => expect(screen.getByText('Two Gentlemen of Verona')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: /1\. Study/i }));
    expect(screen.getByRole('heading', { level: 2 })).toHaveTextContent(
      'Who did the narrator meet at the outskirts of Verona?',
    );

    await userEvent.click(screen.getByRole('button', { name: /Tap to Show Answer/i }));
    expect(screen.getByText(/வெரோனா நகரின்/)).toBeInTheDocument();
  });

  it('renders Grammar hub and opens Voice Cheat-Sheet', async () => {
    examService.listGrammar.mockResolvedValue([
      {
        grammar_id: 'g0',
        slug: 'gram-voice_rule-01',
        topic: 'voice_rule',
        question_no: 'Q.29',
        order_index: 1,
        group_label: 'Simple Present',
        prompt: 'eat / eats',
        instruction: 'Passive verb form',
        answer: 'is / am / are + eaten',
        explanation_ta: 'நிகழ்காலம்',
        rule_tip: 'V1 -> is/am/are + V3',
        options: ['is / am / are + eaten', 'was + eaten', 'had been eaten', 'will be eaten'],
      },
      {
        grammar_id: 'g1',
        slug: 'gram-voice-01',
        topic: 'voice',
        question_no: 'Q.29',
        order_index: 2,
        group_label: 'Active → Passive',
        prompt: 'They offered the job to Sundari.',
        instruction: 'Change the voice.',
        answer: 'The job was offered by them to Sundari.',
        explanation_ta: 'offered -> was offered',
        rule_tip: 'was/were + V3',
        options: [
          'The job was offered by them to Sundari.',
          'The job is offered by them.',
          'The job has been offered.',
          'The job was offer.',
        ],
      },
    ]);

    renderWithProviders(<GrammarPage />);
    await waitFor(() => expect(screen.getByText('Active & Passive Voice')).toBeInTheDocument());

    const cheatButtons = screen.getAllByRole('button', { name: /Cheat-Sheet/i });
    await userEvent.click(cheatButtons[1]);
    expect(screen.getByText('is / am / are + eaten')).toBeInTheDocument();
  });
});
