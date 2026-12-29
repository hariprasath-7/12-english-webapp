import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import PyqPage from '../pages/student/PyqPage';

const MOCK_PAPERS = [
  {
    paper_id: 'p-2026',
    slug: 'tn12-english-2026',
    year: 2026,
    paper_code: '9011',
    title: 'TN 12th Public Exam 2026 — English',
    subject: 'English',
    max_marks: 90,
    duration_minutes: 180,
    instructions: [],
    question_count: 3,
    best_score: 76,
    attempt_count: 1,
    in_progress_attempt: null,
  },
  {
    paper_id: 'p-2025',
    slug: 'tn12-english-2025',
    year: 2025,
    paper_code: '8311',
    title: 'TN 12th Public Exam 2025 — English',
    subject: 'English',
    max_marks: 90,
    duration_minutes: 180,
    instructions: [],
    question_count: 3,
    best_score: null,
    attempt_count: 0,
    in_progress_attempt: null,
  },
];

const MOCK_DETAIL_2025 = {
  paper_id: 'p-2025',
  slug: 'tn12-english-2025',
  year: 2025,
  paper_code: '8311',
  title: 'TN 12th Public Exam 2025 — English',
  subject: 'English',
  max_marks: 90,
  duration_minutes: 180,
  instructions: [],
  attempts: [],
  questions: [
    {
      question_id: 'q1',
      slug: '2025-q01',
      part: 'PART_I',
      section: 'PART_I',
      section_title: 'Part I — One Marks',
      section_instruction: 'Choose the synonym.',
      q_number: 1,
      sub_label: null,
      choice_group: null,
      required_count: null,
      question_type: 'mcq',
      marks: 1,
      order_index: 0,
      prompt: 'These two children had given me a profound lesson.',
      underlined_text: 'profound',
      passage_or_lines: null,
      chart_data: null,
      options: [
        { code: 'a', text: 'genuine' },
        { code: 'b', text: 'complete' },
        { code: 'c', text: 'prosaic' },
        { code: 'd', text: 'very great' },
      ],
      correct_option: 'd',
      model_answer: '(d) very great',
      keywords: ['very great'],
      explanation_en: "'Profound' means very great.",
      explanation_ta: 'மிக ஆழமான, மிகப் பெரிய பாடம் என்பதே இச்சொல்லின் பொருள்.',
      topic_tag: 'Synonyms',
      board_note: null,
    },
    {
      question_id: 'q39',
      slug: '2025-q39',
      part: 'PART_III',
      section: 'SEC_3',
      section_title: 'Part III · Section 3',
      section_instruction: 'Answer any three.',
      q_number: 39,
      sub_label: null,
      choice_group: 'P3_S3',
      required_count: 3,
      question_type: 'skill',
      marks: 3,
      order_index: 1,
      prompt: 'Study the following pie-chart and answer the questions.',
      underlined_text: null,
      passage_or_lines: null,
      chart_data: {
        type: 'pie',
        title: 'School Annual Day Event Participants',
        total: 100,
        items: [
          { label: 'Dance', value: 35, color: '#4f46e5' },
          { label: 'Folk Songs', value: 20, color: '#f59e0b' },
          { label: 'Drama', value: 20, color: '#10b981' },
          { label: 'Miming', value: 15, color: '#ec4899' },
          { label: 'Classical Songs', value: 10, color: '#64748b' },
        ],
      },
      options: [],
      correct_option: null,
      model_answer: '(i) 55 students. (ii) Classical Songs. (iii) True.',
      keywords: ['55', 'classical songs', 'true'],
      explanation_en: 'Add Dance (35) and Drama (20).',
      explanation_ta: 'வட்ட விளக்கப்படத்தைப் பார்த்து விடையளிக்கவும்.',
      topic_tag: 'Pie-Chart Interpretation',
      board_note: null,
    },
  ],
};

vi.mock('../services/pyqService', () => ({
  pyqService: {
    listPapers: vi.fn(),
    getPaper: vi.fn(),
    createOrResumeAttempt: vi.fn(),
    updateAttempt: vi.fn(),
    submitAttempt: vi.fn(),
  },
}));

vi.mock('../utils/tts', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    speakText: vi.fn(),
    speakTamil: vi.fn(),
    stopSpeaking: vi.fn(),
    listEnglishVoices: () => [],
  };
});

import { pyqService } from '../services/pyqService';

function renderPyq() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={['/pyq']}>
        <Routes>
          <Route path="/pyq" element={<PyqPage />} />
          <Route path="/one-marks" element={<div>One-Marks Page</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('PYQ Papers section', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    pyqService.listPapers.mockResolvedValue(MOCK_PAPERS);
    pyqService.getPaper.mockResolvedValue(MOCK_DETAIL_2025);
    pyqService.createOrResumeAttempt.mockResolvedValue({
      attempt_id: 'att-1',
      paper_id: 'p-2025',
      mode: 'practice',
      status: 'in_progress',
      answers: {},
      max_score: 90,
      remaining_seconds: null,
      started_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    pyqService.updateAttempt.mockResolvedValue({ attempt_id: 'att-1', status: 'in_progress' });
    pyqService.submitAttempt.mockImplementation(async (_id, payload) => ({
      attempt_id: 'att-1',
      paper_id: 'p-2025',
      mode: 'exam',
      status: 'submitted',
      answers: payload.answers,
      max_score: 90,
    }));
  });

  it('lists 2026 & 2025 papers, practices MCQ with Tamil, shows pie chart, and types hybrid answer', async () => {
    const user = userEvent.setup();
    renderPyq();

    expect(await screen.findByText('TN 12th Public Exam 2026 — English')).toBeInTheDocument();
    expect(screen.getByText('TN 12th Public Exam 2025 — English')).toBeInTheDocument();
    expect(screen.getByText('76/90')).toBeInTheDocument();

    // Open 2025 in Practice Mode
    const practiceButtons = screen.getAllByRole('button', { name: /Practice All Qs/i });
    await user.click(practiceButtons[1]);

    // Part I MCQ renders with underlined word and reveals Tamil explanation immediately
    expect(await screen.findByText('profound')).toBeInTheDocument();
    await user.click(screen.getByText('very great'));
    expect(await screen.findByText(/Correct!/i)).toBeInTheDocument();
    expect(screen.getByText(/மிக ஆழமான/)).toBeInTheDocument();

    // Move to Q.39 pie chart question
    await user.click(screen.getByRole('button', { name: /Next Question/i }));
    expect(await screen.findByText('School Annual Day Event Participants')).toBeInTheDocument();
    expect(screen.getByText('Classical Songs')).toBeInTheDocument();

    // Type hybrid answer and reveal model answer + keyword matching
    const textarea = screen.getByPlaceholderText(/Type your answer here/i);
    await user.type(textarea, '55 students, Classical Songs, true');
    await user.click(screen.getByRole('button', { name: /Show Model Answer/i }));
    expect(await screen.findByText(/Keywords \(3\/3\)/i)).toBeInTheDocument();

    // Self-mark Full & finish scorecard
    await user.click(screen.getByRole('button', { name: /Full \(3\)/i }));
    await user.click(screen.getByRole('button', { name: /Finish & View Score/i }));
    expect(await screen.findByText(/Paper Scorecard/i)).toBeInTheDocument();
  });

  it('runs Real Exam Mode submit through Guided Marking Sheet to Scorecard', async () => {
    const user = userEvent.setup();
    pyqService.createOrResumeAttempt.mockResolvedValue({
      attempt_id: 'att-exam',
      paper_id: 'p-2025',
      mode: 'exam',
      status: 'in_progress',
      answers: {},
      max_score: 90,
      remaining_seconds: 10800,
      started_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
    renderPyq();

    const examButtons = await screen.findAllByRole('button', { name: /Real Exam \(3h\)/i });
    await user.click(examButtons[1]);

    // Pick wrong answer in Exam Mode — should NOT leak right answer early
    await user.click(await screen.findByText('genuine'));
    expect(screen.queryByText(/Correct Answer:/i)).not.toBeInTheDocument();

    // Submit Paper -> opens Guided Marking Sheet
    await user.click(screen.getByRole('button', { name: /Submit Paper/i }));
    await waitFor(() => expect(pyqService.submitAttempt).toHaveBeenCalled());
    expect(await screen.findByText(/Self-Marking Sheet/i)).toBeInTheDocument();

    // Finish -> Scorecard with Retry button
    await user.click(screen.getByRole('button', { name: /Finish & View Scorecard/i }));
    expect(await screen.findByText(/Retry 1 Wrong \/ Weak Qs/i)).toBeInTheDocument();
  });
});
