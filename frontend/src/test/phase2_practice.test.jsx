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

describe('Issue #2 Student Practice: Study/Test sets of 5, Instant Match & Type-the-Synonym', () => {
  it('opens Unit cards, flips a Study Mode flashcard showing Tamil example, and marks Got It', async () => {
    const user = userEvent.setup();
    const { fetchMock } = renderApp({
      route: '/synonyms',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/practice/lessons', response: LESSONS },
        {
          method: 'POST',
          path: '/api/v1/practice/attempts/batch',
          response: ({ body }) => ({ saved: (body?.attempts || []).length }),
        },
        {
          method: 'GET',
          path: '/api/v1/practice/words',
          response: [
            {
              word_id: '11111111-1111-1111-1111-111111111111',
              word: 'Chatter',
              meaning_en: 'High-pitched quick talking sound',
              meaning_ta: 'கிசுகிசு',
              synonyms: ['babble', 'chirp'],
              example_sentence: 'We heard the chatter of birds.',
              example_sentence_ta: 'பறவைகளின் கீச்சொலியை நாங்கள் கேட்டோம்.',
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

    expect(await screen.findByRole('heading', { name: 'Chatter' })).toBeInTheDocument();
    expect(screen.queryByText('பறவைகளின் கீச்சொலியை நாங்கள் கேட்டோம்.')).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /tap to flip flashcard/i }));
    expect(await screen.findByText('babble, chirp')).toBeInTheDocument();
    expect(screen.getByText('பறவைகளின் கீச்சொலியை நாங்கள் கேட்டோம்.')).toBeInTheDocument();

    // Clicking "Need Practice" repeats the card in Repeat round 2 until "Got It"
    await user.click(screen.getByRole('button', { name: /need practice/i }));
    expect(await screen.findByText(/Repeat round 2/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Chatter' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /got it/i }));
    expect(await screen.findByText(/finished all 1 cards/i)).toBeInTheDocument();
    expect(callsTo(fetchMock, 'POST', '/api/v1/practice/attempts/batch')).toHaveLength(2);
  });

  it('requires repeating wrong words before unlocking next set of 5 in Test Mode', async () => {
    const user = userEvent.setup();
    let submitCount = 0;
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
          response: () => {
            submitCount += 1;
            const correct = submitCount > 1;
            return {
              score: correct ? 1 : 0,
              total: 1,
              percentage: correct ? 100 : 0,
              wrong_word_ids: correct ? [] : ['11111111-1111-1111-1111-111111111111'],
              results: [
                {
                  word_id: '11111111-1111-1111-1111-111111111111',
                  mode: 'choose',
                  word: 'Scarce',
                  lesson_number: 1,
                  lesson_title: 'Two Gentlemen of Verona',
                  selected_answer: correct ? 'rare' : 'active',
                  correct_answer: 'rare',
                  is_correct: correct,
                  meaning_en: 'Very hard to find',
                  meaning_ta: 'அரிதான',
                  synonyms: ['rare'],
                  example_sentence: 'Water was scarce.',
                  example_sentence_ta: 'தண்ணீர் அரிதாக இருந்தது.',
                  selected_option_note: null,
                },
              ],
            };
          },
        },
      ],
    });

    await user.click(await screen.findByRole('button', { name: /^test$/i }));
    await user.click(await screen.findByRole('button', { name: /start test/i }));

    await user.click(await screen.findByRole('button', { name: /^B\s*active$/i }));
    await user.click(screen.getByRole('button', { name: /submit test/i }));

    expect(await screen.findByText(/0 \/ 1 \(0%\)/i)).toBeInTheDocument();
    expect(screen.getByText('தண்ணீர் அரிதாக இருந்தது.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /repeat wrong words \(1\)/i }));

    await user.click(await screen.findByRole('button', { name: /^A\s*rare$/i }));
    await user.click(screen.getByRole('button', { name: /submit test/i }));
    expect(await screen.findByText(/1 \/ 1 \(100%\)/i)).toBeInTheDocument();
  });

  it('runs instant 5-pair Match Words with strike-through and Nahhh! feedback', async () => {
    const user = userEvent.setup();
    const pairMap = { 1: 'rare', 2: 'active', 3: 'polite', 4: 'debris', 5: 'babble' };
    const wordMap = { 1: 'Scarce', 2: 'Brisk', 3: 'Humble', 4: 'Rubble', 5: 'Chatter' };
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
            words: Object.entries(wordMap).map(([id, word]) => ({ id, word, lesson_number: 1 })),
            synonyms: Object.values(pairMap).map((synonym) => ({ synonym })),
          },
        },
        {
          method: 'POST',
          path: '/api/v1/practice/synonyms/match/check',
          response: ({ body }) => {
            const p = body.pairs[0];
            const ok = pairMap[p.word_id] === p.synonym;
            return {
              score: ok ? 1 : 0,
              total: 1,
              results: [
                {
                  word_id: p.word_id,
                  word: wordMap[p.word_id],
                  lesson_number: 1,
                  lesson_title: 'Two Gentlemen of Verona',
                  selected_synonym: p.synonym,
                  correct_synonym: pairMap[p.word_id],
                  is_correct: ok,
                  meaning_en: 'Meaning text',
                  meaning_ta: 'தமிழ் அர்த்தம்',
                  synonyms: [pairMap[p.word_id]],
                  example_sentence: 'Example line.',
                  example_sentence_ta: 'உதாரண வாக்கியம்.',
                },
              ],
            };
          },
        },
      ],
    });

    await user.click(await screen.findByRole('button', { name: /^match$/i }));

    // Wrong tap shows playful Nahhh! Try again
    await user.click(await screen.findByRole('button', { name: /Scarce/i }));
    await user.click(screen.getByRole('button', { name: /^active$/i }));
    expect(await screen.findByText(/Nahhh! Try again/i)).toBeInTheDocument();

    // Match all 5 pairs correctly
    for (const [id, word] of Object.entries(wordMap)) {
      await user.click(screen.getByRole('button', { name: new RegExp(word, 'i') }));
      await user.click(screen.getByRole('button', { name: new RegExp(`^${pairMap[id]}$`, 'i') }));
    }

    expect(await screen.findByText(/All 5 pairs matched!/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Next 5 words/i })).toBeInTheDocument();
    expect(screen.getAllByText('உதாரண வாக்கியம்.').length).toBeGreaterThan(0);
    // Matched word card is disabled and struck through
    const scarceCard = screen.getByRole('button', { name: /^Scarce/i });
    expect(scarceCard).toBeDisabled();
    expect(scarceCard.querySelector('.line-through')?.textContent).toBe('Scarce');
  });

  it('runs Type-the-Synonym with hint, case-insensitive check, show answer & repeat round', async () => {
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
          path: '/api/v1/practice/spelling/set',
          response: [
            {
              word_id: '11111111-1111-1111-1111-111111111111',
              difficulty: 'easy',
              lesson_number: 1,
              lesson_title: 'Two Gentlemen of Verona',
              speech_text: 'Chatter',
              question_word: 'Chatter',
              hint_meaning_ta: 'கிசுகிசு',
              letter_count: 6,
              first_letter: 'b',
              speech_sentence: 'We heard the chatter of birds.',
              masked_sentence: null,
            },
          ],
        },
        {
          method: 'POST',
          path: '/api/v1/practice/spelling/check',
          response: ({ body }) => {
            if (body.reveal) {
              return {
                is_correct: false,
                case_mismatch_only: false,
                submitted_answer: body.answer,
                expected_word: 'Chatter',
                expected_synonym: 'babble',
                lesson_number: 1,
                lesson_title: 'Two Gentlemen of Verona',
                meaning_en: 'High-pitched quick talking sound',
                meaning_ta: 'கிசுகிசு',
                synonyms: ['babble', 'chirp'],
                example_sentence: 'We heard the chatter of birds.',
                example_sentence_ta: 'பறவைகளின் கீச்சொலியை நாங்கள் கேட்டோம்.',
                message: 'Accepted synonym(s): babble, chirp',
              };
            }
            const ok = ['babble', 'chirp'].includes(body.answer.trim().toLowerCase());
            return {
              is_correct: ok,
              case_mismatch_only: false,
              submitted_answer: body.answer,
              expected_word: ok ? 'Chatter' : null,
              expected_synonym: ok ? 'babble' : null,
              lesson_number: 1,
              lesson_title: 'Two Gentlemen of Verona',
              meaning_en: ok ? 'High-pitched quick talking sound' : null,
              meaning_ta: ok ? 'கிசுகிசு' : null,
              synonyms: ok ? ['babble', 'chirp'] : [],
              example_sentence: ok ? 'We heard the chatter of birds.' : null,
              example_sentence_ta: ok ? 'பறவைகளின் கீச்சொலியை நாங்கள் கேட்டோம்.' : null,
              message: ok
                ? 'Correct! That is a right synonym.'
                : 'Not quite right. Try another synonym or use Hint / Show answer.',
            };
          },
        },
      ],
    });

    expect(await screen.findByRole('heading', { name: 'Chatter' })).toBeInTheDocument();
    expect(screen.getByText(/கிசுகிசு/)).toBeInTheDocument();

    // Hint reveals first letter + letter count
    await user.click(screen.getByRole('button', { name: /^hint$/i }));
    expect(await screen.findByText(/6 letters/i)).toBeInTheDocument();

    // Wrong attempt enables Show answer
    const input = screen.getByLabelText(/type a synonym/i);
    await user.type(input, 'wrongword');
    await user.click(screen.getByRole('button', { name: /check synonym/i }));
    expect(await screen.findByText(/not quite right/i)).toBeInTheDocument();

    // Show answer reveals synonyms + Tamil example and marks for repeat
    await user.click(screen.getByRole('button', { name: /show answer/i }));
    expect(await screen.findByText(/பறவைகளின் கீச்சொலியை நாங்கள் கேட்டோம்\./)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /repeat 1 word/i }));

    // Repeat round: type alternate synonym in uppercase -> mastered!
    expect(await screen.findByText(/Repeat round 2/i)).toBeInTheDocument();
    await user.type(screen.getByLabelText(/type a synonym/i), 'CHIRP');
    await user.click(screen.getByRole('button', { name: /check synonym/i }));
    expect(await screen.findByText(/Correct! That is a right synonym\./i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /finish set/i }));
    expect(await screen.findByText(/All 1 synonyms mastered!/i)).toBeInTheDocument();
  });
});
