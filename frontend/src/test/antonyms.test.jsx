import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp, STUDENT_PROFILE } from './utils';

const ANTONYMS = [
  {
    antonym_id: 'a1',
    word: 'Tiny',
    antonyms: ['large'],
    antonym_display: 'large',
    meaning_en: 'Very, very small',
    meaning_ta: 'மிகச் சிறிய',
    antonym_meaning_en: 'Very big',
    antonym_meaning_ta: 'பெரிய',
    example_sentence: 'A tiny ant climbed up a large mango tree.',
    example_sentence_ta: 'மிகச் சிறிய எறும்பு ஒரு பெரிய மாமரத்தில் ஏறியது.',
    prefix_tip: null,
    pdf_note: null,
    set_number: 1,
    order_index: 0,
    lesson_number: null,
    lesson_title: null,
    latest_status: null,
  },
  {
    antonym_id: 'a2',
    word: 'Disapprove',
    antonyms: ['approve'],
    antonym_display: 'approve',
    meaning_en: 'Say no',
    meaning_ta: 'ஏற்க மறுத்தல்',
    antonym_meaning_en: 'Say yes',
    antonym_meaning_ta: 'அங்கீகரித்தல்',
    example_sentence: 'Teachers disapprove of cheating and approve of honesty.',
    example_sentence_ta: 'ஆசிரியர்கள் நேர்மையை அங்கீகரிப்பார்கள்.',
    prefix_tip: 'dis + approve = disapprove',
    pdf_note: null,
    set_number: 1,
    order_index: 1,
    lesson_number: 1,
    lesson_title: 'Two Gentlemen of Verona',
    latest_status: null,
  },
  {
    antonym_id: 'a3',
    word: 'Brisk',
    antonyms: ['inactive'],
    antonym_display: 'inactive',
    meaning_en: 'Quick and lively',
    meaning_ta: 'சுறுசுறுப்பான',
    antonym_meaning_en: 'Lazy',
    antonym_meaning_ta: 'செயலற்ற',
    example_sentence: 'We took a brisk walk.',
    example_sentence_ta: 'நாங்கள் சுறுசுறுப்பாக நடந்தோம்.',
    prefix_tip: 'in + active = inactive',
    pdf_note: null,
    set_number: 1,
    order_index: 2,
    lesson_number: 1,
    lesson_title: 'Two Gentlemen of Verona',
    latest_status: null,
  },
  {
    antonym_id: 'a4',
    word: 'Scarce',
    antonyms: ['adequate'],
    antonym_display: 'adequate',
    meaning_en: 'Very little',
    meaning_ta: 'அரிதான',
    antonym_meaning_en: 'Enough',
    antonym_meaning_ta: 'போதுமான',
    example_sentence: 'Water is scarce in summer.',
    example_sentence_ta: 'கோடையில் தண்ணீர் அரிது.',
    prefix_tip: null,
    pdf_note: null,
    set_number: 1,
    order_index: 3,
    lesson_number: 1,
    lesson_title: 'Two Gentlemen of Verona',
    latest_status: null,
  },
  {
    antonym_id: 'a5',
    word: 'Sturdy',
    antonyms: ['weak'],
    antonym_display: 'weak',
    meaning_en: 'Strong',
    meaning_ta: 'உறுதியான',
    antonym_meaning_en: 'Not strong',
    antonym_meaning_ta: 'பலவீனமான',
    example_sentence: 'This bridge is sturdy, not weak.',
    example_sentence_ta: 'இந்த பாலம் உறுதியானது.',
    prefix_tip: null,
    pdf_note: null,
    set_number: 1,
    order_index: 4,
    lesson_number: 5,
    lesson_title: 'The Chair',
    latest_status: null,
  },
];

const SETS = [
  {
    set_number: 1,
    total_words: 5,
    learned_count: 0,
    need_practice_count: 0,
    correct_count: 0,
    wrong_count: 0,
  },
];

function antonymRoutes() {
  return [
    { method: 'GET', path: '/api/v1/antonyms/sets', response: SETS },
    { method: 'GET', path: '/api/v1/antonyms/words', response: ANTONYMS },
    {
      method: 'POST',
      path: '/api/v1/antonyms/attempts/batch',
      response: ({ body }) => ({ saved: (body?.attempts || []).length }),
    },
  ];
}

describe('Antonyms (Opposites) for 10-year-old learners', () => {
  it('shows Set 1 cards, flips to show Tamil opposite + Prefix Trick, runs Quick Quiz with To retry', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/antonyms',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: antonymRoutes(),
    });

    expect(await screen.findByText(/Set 1 · 5 pairs/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /1\. Study/i }));

    // Card front shows Word + Tamil meaning
    expect(await screen.findByRole('heading', { name: 'Tiny' })).toBeInTheDocument();
    expect(screen.getByText('மிகச் சிறிய')).toBeInTheDocument();

    // Flip card to see side-by-side Word ↔ Opposite + Tamil + Story sentence
    await user.click(screen.getByText(/Tap card to see the OPPOSITE/i));
    expect(await screen.findByText('large')).toBeInTheDocument();
    expect(screen.getByText('பெரிய')).toBeInTheDocument();
    expect(screen.getByText(/A tiny ant climbed up a large mango tree/i)).toBeInTheDocument();

    // Move to Disapprove to verify Prefix Trick badge
    await user.click(screen.getByRole('button', { name: /got it/i }));
    await user.click(screen.getByText(/Tap card to see the OPPOSITE/i));
    expect(await screen.findByText(/Prefix Trick: dis \+ approve = disapprove/i)).toBeInTheDocument();

    // Finish remaining 4 learn cards -> enters Quick Quiz
    for (let i = 0; i < 4; i += 1) {
      await user.click(screen.getByRole('button', { name: /got it/i }));
    }
    expect(await screen.findByText(/Step 2: Quick Quiz/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /hint \(தமிழ்\)/i }));
    expect(await screen.findByText(/தமிழ் குறிப்பு:/i)).toBeInTheDocument();
  });

  it('plays Match Opposites with Hint (தமிழ்) and completes Set 1', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/antonyms',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: antonymRoutes(),
    });

    await user.click(await screen.findByRole('button', { name: /2\. Match/i }));
    expect(await screen.findByText(/Tap its OPPOSITE/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /hint \(தமிழ்\)/i }));
    expect(await screen.findByText('மிகச் சிறிய')).toBeInTheDocument();

    const oppMap = Object.fromEntries(ANTONYMS.map((a) => [a.word, a.antonym_display]));
    for (const a of ANTONYMS) {
      await user.click(screen.getByRole('button', { name: new RegExp(a.word, 'i') }));
      await user.click(screen.getByRole('button', { name: new RegExp(`^${oppMap[a.word]}$`, 'i') }));
    }
    expect(await screen.findByText(/All 5 pairs matched!/i)).toBeInTheDocument();
  });

  it('runs Set 1 Test Mode with Hint (தமிழ்) and score', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/antonyms',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: antonymRoutes(),
    });

    await user.click(await screen.findByRole('button', { name: /3\. Test/i }));
    expect(await screen.findByText(/Question 1 \/ 5/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /hint \(தமிழ்\)/i }));
    expect(await screen.findByText(/தமிழ் குறிப்பு:/i)).toBeInTheDocument();
  });
});
