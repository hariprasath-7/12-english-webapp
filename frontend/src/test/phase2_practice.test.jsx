import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp, STUDENT_PROFILE, callsTo } from './utils';
import { formatPhraseHint } from '../utils/studyProgress';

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
  it('runs Study Mode as Set of 5: Learn cards repeat Need Practice, then Quick Quiz repeats wrong until right', async () => {
    const user = userEvent.setup();
    const deck = [
      {
        word_id: 'w1',
        word: 'Chatter',
        meaning_en: 'High-pitched quick talking sound',
        meaning_ta: 'கிசுகிசு',
        synonyms: ['babble', 'chirp'],
        example_sentence: 'We heard the chatter of birds.',
        example_sentence_ta: 'பறவைகளின் கீச்சொலியை நாங்கள் கேட்டோம்.',
        difficulty: 'hard',
        lesson_number: 1,
        lesson_title: 'Two Gentlemen of Verona',
        latest_status: 'need_practice',
      },
      {
        word_id: 'w2',
        word: 'Scarce',
        meaning_en: 'Very hard to find',
        meaning_ta: 'அரிதான',
        synonyms: ['rare'],
        example_sentence: 'Water was scarce.',
        example_sentence_ta: 'தண்ணீர் அரிதாக இருந்தது.',
        difficulty: 'hard',
        lesson_number: 1,
        lesson_title: 'Two Gentlemen of Verona',
        latest_status: 'need_practice',
      },
      {
        word_id: 'w3',
        word: 'Brisk',
        meaning_en: 'Quick and full of energy',
        meaning_ta: 'சுறுசுறுப்பான',
        synonyms: ['active'],
        example_sentence: 'We went for a brisk walk.',
        example_sentence_ta: 'நாங்கள் சுறுசுறுப்பான நடைப்பயிற்சிக்குச் சென்றோம்.',
        difficulty: 'hard',
        lesson_number: 1,
        lesson_title: 'Two Gentlemen of Verona',
        latest_status: 'need_practice',
      },
      {
        word_id: 'w4',
        word: 'Humble',
        meaning_en: 'Polite and not proud',
        meaning_ta: 'பணிவான',
        synonyms: ['polite'],
        example_sentence: 'He remained humble.',
        example_sentence_ta: 'அவர் பணிவாகவே இருந்தார்.',
        difficulty: 'hard',
        lesson_number: 1,
        lesson_title: 'Two Gentlemen of Verona',
        latest_status: 'need_practice',
      },
      {
        word_id: 'w5',
        word: 'Rubble',
        meaning_en: 'Broken pieces of stone',
        meaning_ta: 'இடிபாடுகள்',
        synonyms: ['debris'],
        example_sentence: 'They cleared the rubble.',
        example_sentence_ta: 'அவர்கள் இடிபாடுகளை அகற்றினர்.',
        difficulty: 'hard',
        lesson_number: 1,
        lesson_title: 'Two Gentlemen of Verona',
        latest_status: 'need_practice',
      },
      {
        word_id: 'w6',
        word: 'Hawk',
        meaning_en: 'Sell things loudly',
        meaning_ta: 'கூவி விற்றல்',
        synonyms: ['peddle'],
        example_sentence: 'Boys hawk papers.',
        example_sentence_ta: 'சிறுவர்கள் செய்தித்தாள்களை விற்கிறார்கள்.',
        difficulty: 'hard',
        lesson_number: 1,
        lesson_title: 'Two Gentlemen of Verona',
        latest_status: 'need_practice',
      },
    ];
    const synMap = Object.fromEntries(deck.map((w) => [w.word, w.synonyms[0]]));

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
        { method: 'GET', path: '/api/v1/practice/words', response: deck },
      ],
    });

    expect(await screen.findByText('Two Gentlemen of Verona')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /1\. Study/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /2\. Match/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /3\. Test/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /4\. Type/i })).toBeInTheDocument();
    await user.click(await screen.findByRole('button', { name: /1\. Study/i }));

    // Step 1: Learn Set 1 of 2 (first 5 alphabetically: Brisk, Chatter, Humble, Rubble, Scarce)
    expect(await screen.findByText(/Set 1 \/ 2 · 6 total/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Set 1/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Set 2/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Brisk' })).toBeInTheDocument();
    // Only personal status badge ("Marked Hard") shown; no duplicate difficulty "hard" badge (only the Hard button itself)
    expect(screen.getByText('Marked Hard')).toBeInTheDocument();
    expect(screen.getAllByText(/^hard$/i)).toHaveLength(1);

    // Flip and verify Tamil example, pronunciation bracket, and synonym answer speaker button
    expect(screen.getByText('(பிரிஸ்க்)')).toBeInTheDocument();
    await user.click(screen.getByText(/Tap card to see meaning/i));
    expect(await screen.findByText('நாங்கள் சுறுசுறுப்பான நடைப்பயிற்சிக்குச் சென்றோம்.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Hear synonym active/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^hard$/i }));
    expect(await screen.findByText(/added back to this set/i)).toBeInTheDocument();

    // Mark remaining 4 cards + the re-queued Brisk as Got It -> automatically enters Step 2: Quick Quiz!
    for (let i = 0; i < 5; i += 1) {
      await user.click(screen.getByRole('button', { name: /got it/i }));
    }

    expect(await screen.findByText(/Step 2: Quick Quiz/i)).toBeInTheDocument();
    const quizHintBtn = screen.getByRole('button', { name: /hint \(தமிழ்\)/i });
    await user.click(quizHintBtn);
    expect(await screen.findByText(/தமிழ் குறிப்பு:/i)).toBeInTheDocument();

    // Deliberately answer Q1 WRONG -> must come back in this SAME Set 1!
    const getOptionButtons = () => screen.getAllByRole('button').filter((b) => Boolean(b.querySelector('span.flex-1')));
    const firstQuizWord = (await screen.findByRole('heading', { level: 2 })).textContent.trim();
    const wrongBtn = getOptionButtons().find(
      (b) => b.querySelector('span.flex-1').textContent.trim().toLowerCase() !== synMap[firstQuizWord],
    );
    await user.click(wrongBtn);
    expect(await screen.findByText(/will come back in this set/i)).toBeInTheDocument();
    expect(screen.getByText(/To retry: 1/i)).toBeInTheDocument();
    expect(screen.queryByText(/\d+\s+Wrong/i)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^Next$/i }));

    // Now answer every remaining question (including the repeated Q1) RIGHT!
    for (let step = 0; step < 5; step += 1) {
      const qWord = screen.getByRole('heading', { level: 2 }).textContent.trim();
      const rightSyn = synMap[qWord];
      const rightBtn = getOptionButtons().find(
        (b) => b.querySelector('span.flex-1').textContent.trim().toLowerCase() === rightSyn,
      );
      await user.click(rightBtn);
      await user.click(screen.getByRole('button', { name: /^(Next|Finish set)$/i }));
    }

    // Set 1 Mastered summary shows Mastered 5/5, Got right first try 4/5, and the retried word
    expect(await screen.findByText(/Set 1 of 2 Mastered/i)).toBeInTheDocument();
    expect(screen.getByText(/5\/5/)).toBeInTheDocument();
    expect(screen.getByText(/4\/5/)).toBeInTheDocument();
    expect(screen.getByText(/Words you retried \(1\)/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Next 1 words/i })).toBeInTheDocument();
    expect(callsTo(fetchMock, 'POST', '/api/v1/practice/attempts/batch').length).toBeGreaterThanOrEqual(1);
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
                hint_meaning_ta: 'அரிதான',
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

    await user.click(await screen.findByRole('button', { name: /3\. Test/i }));
    await user.click(await screen.findByRole('button', { name: /start test/i }));

    expect(await screen.findByText(/1 of 23 total/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /hint \(தமிழ்\)/i }));
    expect(await screen.findByText(/தமிழ் குறிப்பு:\s*அரிதான/i)).toBeInTheDocument();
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
            words: Object.entries(wordMap).map(([id, word]) => ({
              id,
              word,
              lesson_number: 1,
              hint_meaning_ta: `பொருள்-${id}`,
            })),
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

    await user.click(await screen.findByRole('button', { name: /2\. Match/i }));
    expect(await screen.findByText(/5 pairs · 23 total words/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /hint \(தமிழ்\)/i }));
    expect(await screen.findByText('பொருள்-1')).toBeInTheDocument();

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

    // Wrong attempt enables Show answer and shows To retry: 1 (no red Wrong counter)
    const input = screen.getByLabelText(/type a synonym/i);
    await user.type(input, 'wrongword');
    await user.click(screen.getByRole('button', { name: /check synonym/i }));
    expect(await screen.findByText(/not quite right/i)).toBeInTheDocument();
    expect(screen.getByText(/To retry: 1/i)).toBeInTheDocument();
    expect(screen.queryByText(/\d+\s+Wrong/i)).not.toBeInTheDocument();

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
    expect(screen.getByText(/Got right first try/i)).toBeInTheDocument();
    expect(screen.getByText(/Words you retried \(1\)/i)).toBeInTheDocument();
  });

  it('formats single-word and multi-word PDF phrase hints cleanly', () => {
    expect(formatPhraseHint('rare')).toEqual({
      wordCount: 1,
      letterCount: 4,
      pattern: 'r___',
      label: '4 letters: r___',
    });
    expect(formatPhraseHint('sell things loudly')).toEqual({
      wordCount: 3,
      letterCount: 16,
      pattern: 's___ t_____ l_____',
      label: '3 words: s___ t_____ l_____',
    });
    expect(formatPhraseHint("raise one's shoulders").pattern).toBe("r____ o__'_ s________");
  });
});
