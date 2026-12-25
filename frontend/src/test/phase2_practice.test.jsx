import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp, STUDENT_PROFILE, callsTo } from './utils';

const SUMMARY = {
  published_words_count: 10,
  can_practice_synonyms: true,
  synonyms_attempts: 2,
  synonyms_correct: 1,
  synonyms_accuracy_percent: 50,
  spelling_attempts: 2,
  spelling_correct: 1,
  spelling_accuracy_percent: 50,
  weak_words: [],
};

const LESSONS = [
  {
    lesson_number: 1,
    title: 'Two Gentlemen of Verona',
    total_words: 23,
    learned_count: 5,
    need_practice_count: 1,
  },
];

describe('Phase 2 Student Practice: Unit Study Mode, Test Mode & Listen & Spell', () => {
  it('opens Unit cards, flips a Study Mode flashcard, and marks Got It', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderApp({
      route: '/synonyms',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/practice/lessons', response: LESSONS },
        {
          method: 'GET',
          path: '/api/v1/practice/words',
          response: [
            {
              word_id: '11111111-1111-1111-1111-111111111111',
              word: 'Shrug',
              meaning_en: "Raise one's shoulders",
              meaning_ta: 'தோளைக் குலுக்குதல்',
              synonyms: ["raise one's shoulders"],
              example_sentence: 'He gave a shrug.',
              difficulty: 'easy',
              lesson_number: 1,
              lesson_title: 'Two Gentlemen of Verona',
              latest_status: null,
            },
          ],
        },
        {
          method: 'POST',
          path: '/api/v1/practice/flashcard',
          response: ({ body }) => ({ word_id: body.word_id, status: body.status }),
        },
      ],
    });

    expect(await screen.findByText('Two Gentlemen of Verona')).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /^study$/i }));

    // Front of card hides meaning until tapped
    expect(await screen.findByRole('heading', { name: 'Shrug' })).toBeInTheDocument();
    expect(screen.queryByText('தோளைக் குலுக்குதல்')).not.toBeInTheDocument();

    // Flip card to see meaning
    await user.click(screen.getByRole('button', { name: /tap to flip flashcard/i }));
    expect(await screen.findByText('தோளைக் குலுக்குதல்')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /got it/i }));
    expect(await screen.findByText(/finished all 1 cards/i)).toBeInTheDocument();
    expect(callsTo(fetchMock, 'POST', '/api/v1/practice/flashcard')).toHaveLength(1);
  });

  it('runs a Synonyms Test Mode session and shows score & unit review', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/synonyms',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/practice/lessons', response: LESSONS },
        {
          method: 'POST',
          path: '/api/v1/practice/synonyms/test',
          response: {
            title: 'Unit 1: Two Gentlemen of Verona',
            lesson_number: 1,
            questions: [
              {
                word_id: '11111111-1111-1111-1111-111111111111',
                mode: 'choose',
                difficulty: 'easy',
                lesson_number: 1,
                lesson_title: 'Two Gentlemen of Verona',
                speech_text: 'Scarce',
                options: ['rare', 'active', 'polite', 'debris'],
              },
            ],
          },
        },
        {
          method: 'POST',
          path: '/api/v1/practice/synonyms/test/submit',
          response: {
            score: 1,
            total: 1,
            percentage: 100,
            wrong_word_ids: [],
            results: [
              {
                word_id: '11111111-1111-1111-1111-111111111111',
                mode: 'choose',
                word: 'Scarce',
                lesson_number: 1,
                lesson_title: 'Two Gentlemen of Verona',
                selected_answer: 'rare',
                correct_answer: 'rare',
                is_correct: true,
                meaning_en: 'Very hard to find',
                meaning_ta: 'அரிதான',
                synonyms: ['rare'],
                example_sentence: 'Water was scarce.',
                selected_option_note: null,
              },
            ],
          },
        },
      ],
    });

    await user.click(await screen.findByRole('button', { name: /^test$/i }));
    await user.click(await screen.findByRole('button', { name: /start test/i }));

    expect(await screen.findByRole('heading', { name: 'Scarce' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^A\s*rare$/i }));
    await user.click(screen.getByRole('button', { name: /submit test/i }));

    expect(await screen.findByText(/1 \/ 1 \(100%\)/i)).toBeInTheDocument();
    expect(screen.getByText('அரிதான')).toBeInTheDocument();
  });

  it('runs Match Words (4 pairs) inside a Unit card', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/synonyms',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/practice/lessons', response: LESSONS },
        {
          method: 'GET',
          path: '/api/v1/practice/synonyms/match',
          response: {
            words: [
              { id: '1', word: 'Scarce', lesson_number: 1 },
              { id: '2', word: 'Brisk', lesson_number: 1 },
              { id: '3', word: 'Humble', lesson_number: 1 },
              { id: '4', word: 'Rubble', lesson_number: 1 },
            ],
            synonyms: [{ synonym: 'rare' }, { synonym: 'active' }, { synonym: 'polite' }, { synonym: 'debris' }],
          },
        },
        {
          method: 'POST',
          path: '/api/v1/practice/synonyms/match/check',
          response: {
            score: 4,
            total: 4,
            results: [
              {
                word_id: '1',
                word: 'Scarce',
                lesson_number: 1,
                lesson_title: 'Two Gentlemen of Verona',
                selected_synonym: 'rare',
                correct_synonym: 'rare',
                is_correct: true,
                meaning_en: 'Hard to find',
                meaning_ta: 'அரிதான',
                synonyms: ['rare'],
                example_sentence: null,
              },
            ],
          },
        },
      ],
    });

    await user.click(await screen.findByRole('button', { name: /^match$/i }));
    await user.click(await screen.findByRole('button', { name: /Scarce/i }));
    await user.click(screen.getByRole('button', { name: /^rare$/i }));
    await user.click(screen.getByRole('button', { name: /Brisk/i }));
    await user.click(screen.getByRole('button', { name: /^active$/i }));
    await user.click(screen.getByRole('button', { name: /Humble/i }));
    await user.click(screen.getByRole('button', { name: /^polite$/i }));
    await user.click(screen.getByRole('button', { name: /Rubble/i }));
    await user.click(screen.getByRole('button', { name: /^debris$/i }));
    await user.click(screen.getByRole('button', { name: /check matches \(4\/4\)/i }));

    expect(await screen.findByText(/score: 4 \/ 4/i)).toBeInTheDocument();
  });

  it('shows letter count, masked sentence, first letter hint and checks case-sensitive spelling', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/spelling?unit=1',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/practice/lessons', response: LESSONS },
        { method: 'GET', path: '/api/v1/practice/summary', response: SUMMARY },
        {
          method: 'GET',
          path: '/api/v1/practice/spelling/next',
          response: {
            word_id: '11111111-1111-1111-1111-111111111111',
            difficulty: 'easy',
            lesson_number: 1,
            lesson_title: 'Two Gentlemen of Verona',
            speech_text: 'Vacation',
            hint_meaning_ta: 'விடுமுறை',
            letter_count: 8,
            first_letter: 'V',
            speech_sentence: 'We went on vacation.',
            masked_sentence: 'We went on ______.',
          },
        },
        {
          method: 'POST',
          path: '/api/v1/practice/spelling/check',
          response: ({ body }) =>
            body.answer === 'Vacation'
              ? {
                  is_correct: true,
                  case_mismatch_only: false,
                  submitted_answer: body.answer,
                  expected_word: 'Vacation',
                  lesson_number: 1,
                  lesson_title: 'Two Gentlemen of Verona',
                  meaning_en: 'A period away from work',
                  meaning_ta: 'விடுமுறை',
                  synonyms: ['Holiday'],
                  example_sentence: 'We went on vacation.',
                  message: 'Correct! Exact spelling and capital letters match.',
                }
              : {
                  is_correct: false,
                  case_mismatch_only: true,
                  submitted_answer: body.answer,
                  expected_word: null,
                  lesson_number: 1,
                  lesson_title: 'Two Gentlemen of Verona',
                  meaning_en: null,
                  meaning_ta: null,
                  synonyms: [],
                  example_sentence: null,
                  message: 'The letters are right, but check capital and small letters!',
                },
        },
      ],
    });

    const input = await screen.findByLabelText(/type the spelling/i);
    expect(screen.queryByText('Vacation')).not.toBeInTheDocument();
    expect(screen.getByText('8 letters')).toBeInTheDocument();
    expect(screen.getByText(/We went on ______\./)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /first letter/i }));
    expect(await screen.findByText(/starts with/i)).toBeInTheDocument();

    await user.type(input, 'vacation');
    await user.click(screen.getByRole('button', { name: /check spelling/i }));
    expect(await screen.findByText(/the letters are right, but check capital and small letters!/i)).toBeInTheDocument();

    await user.clear(input);
    await user.type(input, 'Vacation');
    await user.click(screen.getByRole('button', { name: /check spelling/i }));
    expect(await screen.findByText(/exact spelling and capital letters match/i)).toBeInTheDocument();
  });
});
