import { describe, it, expect } from 'vitest';
import { screen, within } from '@testing-library/react';

import { renderApp, STUDENT_PROFILE, EMPTY_PROGRESS } from './utils';

const NO_ACTIVITY_WITH_LESSON = {
  ...EMPTY_PROGRESS,
  chapters_available: 1,
  total_published_questions: 3,
  chapter_progress: [
    {
      chapter_id: 'c1',
      chapter_number: 1,
      title: 'The Joy of Learning',
      textbook_title: 'TN 12th English',
      total_questions: 3,
      learned: 0,
      needs_practice: 0,
      learning: 0,
      studied: false,
      last_studied_at: null,
    },
  ],
};

const POPULATED = {
  ...EMPTY_PROGRESS,
  chapters_studied: 1,
  chapters_available: 2,
  questions_learned: 2,
  questions_needing_practice: 1,
  total_published_questions: 6,
  tests_completed: 1,
  tests_in_progress: 0,
  mcq_correct: 3,
  mcq_answered: 4,
  mcq_accuracy: 75,
  fill_blank_correct: 1,
  fill_blank_answered: 2,
  fill_blank_accuracy: 50,
  best_score: 100,
  average_score: 80,
  written_self_assessment: { got_it: 2, need_practice: 1 },
  chapter_progress: [
    {
      chapter_id: 'c1',
      chapter_number: 1,
      title: 'The Joy of Learning',
      textbook_title: 'TN 12th English',
      total_questions: 3,
      learned: 2,
      needs_practice: 1,
      learning: 0,
      studied: true,
      last_studied_at: '2026-12-24T10:00:00Z',
    },
    {
      chapter_id: 'c2',
      chapter_number: 2,
      title: 'Kindness Matters',
      textbook_title: 'TN 12th English',
      total_questions: 1,
      learned: 0,
      needs_practice: 0,
      learning: 0,
      studied: false,
      last_studied_at: null,
    },
  ],
  recent_activity: [
    {
      id: 'a1',
      activity_type: 'test_submitted',
      result: 'completed',
      question_id: null,
      chapter_id: 'c1',
      chapter_title: 'The Joy of Learning',
      question_prompt: 'Unit 1 — Practice Test — objective score 4/4',
      created_at: '2026-12-24T10:00:00Z',
    },
    {
      id: 'a2',
      activity_type: 'mcq_answer',
      result: 'correct',
      question_id: 'q1',
      chapter_id: 'c1',
      chapter_title: 'The Joy of Learning',
      question_prompt: 'What does Meena love to do?',
      created_at: '2026-12-24T09:55:00Z',
    },
  ],
  recent_tests: [
    {
      id: 't1',
      title: 'Unit 1 — Practice Test',
      status: 'submitted',
      chapter_title: 'The Joy of Learning',
      question_count: 3,
      objective_score: 4,
      max_objective_marks: 4,
      started_at: '2026-12-24T09:45:00Z',
      submitted_at: '2026-12-24T10:00:00Z',
      written_got_it: 1,
      written_need_practice: 1,
    },
  ],
};

describe('Progress dashboard', () => {
  it('shows the correct empty state when the student has not started', async () => {
    renderApp({
      route: '/progress',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      progress: NO_ACTIVITY_WITH_LESSON,
    });

    expect(await screen.findByRole('heading', { name: /look how far you’ve come/i })).toBeInTheDocument();
    expect(screen.getByText(/you haven’t started learning yet/i)).toBeInTheDocument();
    expect(screen.getAllByText(/no answers yet/i)).toHaveLength(2);
    expect(screen.getByRole('link', { name: /start with a lesson/i })).toBeInTheDocument();
    expect(screen.getByText(/chapters studied/i)).toBeInTheDocument();
  });

  it('shows an empty state when no lessons are published', async () => {
    renderApp({
      route: '/progress',
      token: 'student-token',
      progress: EMPTY_PROGRESS,
    });
    expect(await screen.findByText(/no published lessons yet/i)).toBeInTheDocument();
  });

  it('shows stats, accuracy, chapter progress, activity, test history and separate written self-assessment', async () => {
    renderApp({
      route: '/progress',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      progress: POPULATED,
    });

    expect(await screen.findByRole('heading', { name: /look how far you’ve come/i })).toBeInTheDocument();

    // Objective accuracy and scores.
    expect(screen.getByText('75%')).toBeInTheDocument();
    expect(screen.getByText('50%')).toBeInTheDocument();
    expect(screen.getByText('100%')).toBeInTheDocument();
    expect(screen.getByText('80%')).toBeInTheDocument();
    expect(screen.getByText(/\(3\/4\)/)).toBeInTheDocument();

    // Chapter progress.
    expect(screen.getByText(/unit 1: the joy of learning/i)).toBeInTheDocument();
    expect(screen.getByText(/unit 2: kindness matters/i)).toBeInTheDocument();
    expect(screen.getAllByText(/1 to practise/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/2\/3 learned/i)).toBeInTheDocument();
    expect(screen.getByText(/0\/1 learned/i)).toBeInTheDocument();

    // Written self-assessment is clearly separated from objective scores.
    const writtenHeading = screen.getByRole('heading', { name: /written answers — your self-check/i });
    const writtenCard = writtenHeading.closest('div.rounded-2xl');
    expect(within(writtenCard).getByText('2')).toBeInTheDocument();
    expect(within(writtenCard).getByText('1')).toBeInTheDocument();
    expect(within(writtenCard).getByText(/kept separate from objective scores/i)).toBeInTheDocument();

    // Recent activity and test history.
    expect(screen.getByText(/test completed/i)).toBeInTheDocument();
    expect(screen.getByText(/what does meena love to do\?/i)).toBeInTheDocument();
    expect(screen.getByText('Unit 1 — Practice Test')).toBeInTheDocument();
    expect(screen.getByText('4 / 4')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /view result/i })).toHaveAttribute('href', '/tests/t1/result');
    expect(screen.getAllByText(/written self-check/i).length).toBeGreaterThan(0);
  });
});

describe('Student dashboard', () => {
  it('shows the continue-learning hero and stats', async () => {
    const lesson = {
      id: 'c1',
      chapter_number: 1,
      title: 'The Joy of Learning',
      description: 'A simple chapter.',
      textbook_id: 'tb1',
      textbook_title: 'TN 12th English',
      start_page: 1,
      end_page: 10,
      question_counts: { mcq: 3, fill_blank: 1, written: 2, total: 6 },
      progress: { learned: 2, needs_practice: 1, learning: 0, total: 3 },
    };
    renderApp({
      route: '/dashboard',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      lessons: [lesson],
      progress: { ...POPULATED, chapter_progress: [], recent_activity: [], recent_tests: [] },
    });

    expect(await screen.findByText(/continue learning/i)).toBeInTheDocument();
    expect(screen.getByText(/unit 1: the joy of learning/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /continue lesson/i })).toHaveAttribute('href', '/lessons/c1');
    const studyLinks = screen.getAllByRole('link', { name: /study mode/i });
    expect(studyLinks.some((link) => link.getAttribute('href') === '/lessons/c1/study')).toBe(true);
    expect(screen.getByText(/question.* need more practice/i)).toBeInTheDocument();
  });
});
