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
    expect(screen.getByText(/Pass & High-Score Ladder/i)).toBeInTheDocument();
  });

  it('runs Real Exam Mode submit through Guided Marking Sheet to Scorecard without leaking helpers', async () => {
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

    // Helpers MUST be hidden in Real Exam Mode
    expect(await screen.findByText('genuine')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /50\/50 Remove 2 Wrong/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Tamil Clue/i })).not.toBeInTheDocument();

    // Pick wrong answer in Exam Mode — should NOT leak right answer early
    await user.click(screen.getByText('genuine'));
    expect(screen.queryByText(/Correct Answer:/i)).not.toBeInTheDocument();

    // Submit Paper -> opens Guided Marking Sheet
    await user.click(screen.getByRole('button', { name: /Submit Paper/i }));
    await waitFor(() => expect(pyqService.submitAttempt).toHaveBeenCalled());
    expect(await screen.findByText(/Self-Marking Sheet/i)).toBeInTheDocument();

    // Finish -> Scorecard with Retry button
    await user.click(screen.getByRole('button', { name: /Finish & View Scorecard/i }));
    expect(await screen.findByText(/Retry 1 Wrong \/ Weak Qs/i)).toBeInTheDocument();
  });

  it('renders Easy Pass Ladder, table chart, Tamil Clue, 50/50 lifeline, Topic Drills & Help Me Write', async () => {
    const user = userEvent.setup();
    const MOCK_DETAIL_2024 = {
      ...MOCK_DETAIL_2025,
      paper_id: 'p-2024',
      slug: 'tn12-english-2024',
      year: 2024,
      title: 'TN 12th Public Exam 2024 — English',
      questions: [
        ...MOCK_DETAIL_2025.questions,
        {
          question_id: 'q40-2024',
          slug: '2024-q40',
          part: 'PART_III',
          section: 'SEC_3',
          section_title: 'Part III · Section 3',
          section_instruction: 'Study the table and write 3 sentences.',
          q_number: 40,
          sub_label: null,
          choice_group: 'P3_S3',
          required_count: 3,
          question_type: 'skill',
          marks: 3,
          order_index: 2,
          prompt: 'Study the IPL 2023 table and write three sentences.',
          underlined_text: null,
          passage_or_lines: null,
          chart_data: {
            type: 'table',
            title: 'Indian Premier League, 2023 — Play-off Teams',
            headers: ['RANK', 'TEAM', 'P'],
            rows: [
              ['1', 'Gujarat Titans', '20'],
              ['2', 'Chennai Super Kings', '17'],
            ],
            note: 'P - Points',
          },
          options: [],
          correct_option: null,
          model_answer: 'Gujarat Titans topped with 20 points.',
          keywords: ['Gujarat Titans', '20 points'],
          explanation_en: 'Compare points column.',
          explanation_ta: 'அட்டவணையைப் பார்த்து மூன்று வாக்கியங்கள் எழுதவும்.',
          topic_tag: 'Table Interpretation',
          board_note: null,
        },
      ],
    };

    pyqService.getPaper.mockImplementation(async (slug) =>
      slug === 'tn12-english-2026' ? MOCK_DETAIL_2024 : MOCK_DETAIL_2025,
    );
    renderPyq();

    // Easy Pass Ladder + Repeated Topic badge visible on hub
    expect(await screen.findByText(/4 simple steps from zero fear to high marks/i)).toBeInTheDocument();
    expect((await screen.findAllByText(/Repeated in 2 \/ 2/i)).length).toBeGreaterThan(0);

    // Start Step 1 Warmup -> test Tamil Clue (explains the actual question, not generic instructions!) & 50/50
    await user.click(screen.getByRole('button', { name: /Start 5 Qs/i }));
    await user.click(await screen.findByRole('button', { name: /Tamil Clue/i }));
    expect(await screen.findByText(/மிக ஆழமான, மிகப் பெரிய பாடம்/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /50\/50 Remove 2 Wrong/i }));
    expect(await screen.findByText(/50\/50 Used/i)).toBeInTheDocument();

    // Return to hub and open 2024-style paper to test table + Help Me Write
    await user.click(screen.getByRole('button', { name: /^Papers$/i }));
    const practiceButtons = await screen.findAllByRole('button', { name: /Practice All Qs/i });
    await user.click(practiceButtons[0]);

    // Move to Q.40 table question
    await user.click(await screen.findByRole('button', { name: /Next Question/i }));
    await user.click(await screen.findByRole('button', { name: /Next Question/i }));
    expect(await screen.findByText('Indian Premier League, 2023 — Play-off Teams')).toBeInTheDocument();
    expect(screen.getByText('Gujarat Titans')).toBeInTheDocument();

    // Expand Help Me Write and insert keyword chip
    await user.click(screen.getByRole('button', { name: /Help Me Write/i }));
    await user.click(await screen.findByRole('button', { name: /\+ Gujarat Titans/i }));
    expect(screen.getByPlaceholderText(/Type your answer here/i)).toHaveValue('Gujarat Titans');
  });
});
