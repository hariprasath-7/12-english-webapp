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

describe('Phase 2 Student Practice: Beginner-friendly Synonyms & Listen & Spell', () => {
  it('opens Learn Words flashcards first, then runs Synonym Quiz with Tamil hint and feedback', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderApp({
      route: '/synonyms',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/practice/summary', response: SUMMARY },
        {
          method: 'GET',
          path: '/api/v1/practice/words',
          response: [
            {
              word_id: '11111111-1111-1111-1111-111111111111',
              word: 'Vacation',
              meaning_en: 'A period spent away from work or school',
              meaning_ta: 'விடுமுறை',
              synonyms: ['Holiday', 'Break'],
              example_sentence: 'We went on vacation.',
              difficulty: 'easy',
            },
          ],
        },
        {
          method: 'GET',
          path: '/api/v1/practice/synonyms/question',
          response: {
            word_id: '11111111-1111-1111-1111-111111111111',
            mode: 'choose',
            difficulty: 'easy',
            speech_text: 'Vacation',
            hint_meaning_ta: 'விடுமுறை',
            options: ['Holiday', 'Danger', 'Anger', 'Difficulty'],
          },
        },
        {
          method: 'POST',
          path: '/api/v1/practice/synonyms/check',
          response: {
            is_correct: true,
            correct_answer: 'Holiday',
            selected_answer: 'Holiday',
            word: 'Vacation',
            meaning_en: 'A period spent away from work or school',
            meaning_ta: 'விடுமுறை',
            synonyms: ['Holiday', 'Break'],
            example_sentence: 'We went on vacation.',
            selected_option_note: null,
          },
        },
      ],
    });

    // Starts on Learn Words flashcard
    expect(await screen.findByText('Vacation')).toBeInTheDocument();
    expect(screen.getByText('விடுமுறை')).toBeInTheDocument();

    // Move to quiz
    await user.click(screen.getByRole('button', { name: /start synonym quiz/i }));
    expect(await screen.findByRole('heading', { name: 'Vacation' })).toBeInTheDocument();

    // Toggle Tamil hint before answering
    await user.click(screen.getByRole('button', { name: /tamil hint/i }));
    expect(await screen.findByText(/தமிழ் குறிப்பு: விடுமுறை/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^A\s*Holiday$/i }));
    await user.click(screen.getByRole('button', { name: /check answer/i }));

    expect(await screen.findByText(/correct! well done/i)).toBeInTheDocument();
    expect(callsTo(fetchMock, 'POST', '/api/v1/practice/synonyms/check')).toHaveLength(1);
  });

  it('shows letter count, masked sentence, first letter hint and checks case-sensitive spelling', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/spelling',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/practice/summary', response: SUMMARY },
        {
          method: 'GET',
          path: '/api/v1/practice/spelling/next',
          response: {
            word_id: '11111111-1111-1111-1111-111111111111',
            difficulty: 'easy',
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
