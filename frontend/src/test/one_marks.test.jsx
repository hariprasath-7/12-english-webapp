import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp, STUDENT_PROFILE } from './utils';

const MOCK_ONE_MARKS = [
  {
    one_mark_id: 'om1',
    slug: 'compound-001-bus-stop',
    topic: 'compound',
    order_index: 1,
    prompt: 'bus stop',
    answer: 'Noun + Verb',
    meaning_ta: 'பின்னொட்டு நிறைவு',
    related_en: 'compound word, merged terms, combined phrase',
    related_ta: 'ஒருங்கROUP சொற்கள், ஒன்றிணைந்த சொடுச்',
    hint: 'bus (Noun) + stop (Verb)',
    options: ['Noun + Verb', 'Noun + Noun', 'Gerund + Noun', 'Adverb + Verb'],
  },
  {
    one_mark_id: 'om2',
    slug: 'abbr-001-cpu',
    topic: 'abbreviation',
    order_index: 1,
    prompt: 'CPU',
    answer: 'Central Processing Unit',
    meaning_ta: 'கம்ப்யூட்டர்āvரில்',
    hint: 'Central Processing Unit',
    options: [
      'Central Processing Unit',
      'Global Positioning System',
      'Light Emitting Diode',
      'Automated Teller Machine',
    ],
  },
];

describe('Drop 2: One-Marks Hub (15 PDF Topics)', () => {
  it('searches, opens a topic, flips Study card, runs Quick Quiz, and opens Travel 3x player', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/one-marks',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [{ method: 'GET', path: '/api/v1/exam/one-marks', response: MOCK_ONE_MARKS }],
    });

    expect(await screen.findByText(/One-Marks Hub \(15 PDF Topics\)/i)).toBeInTheDocument();

    // Live search across all topics
    const search = screen.getByPlaceholderText(/Search any word/i);
    await user.type(search, 'CPU');
    expect(await screen.findByText('Central Processing Unit')).toBeInTheDocument();
    await user.clear(search);

    // Open Compound Words study cards
    await user.click(screen.getAllByRole('button', { name: /^Study$/i })[1]);
    expect(await screen.findByText('bus stop')).toBeInTheDocument();
    await user.click(screen.getByText(/Tap card to see answer/i));
    expect(screen.getByText(/bus \(Noun\) \+ stop \(Verb\)/i)).toBeInTheDocument();

    // Quick Quiz tab
    await user.click(screen.getByRole('button', { name: /2\. Quick Quiz/i }));
    await user.click(await screen.findByRole('button', { name: /Noun \+ Verb/i }));
    expect(await screen.findByText(/Correct!/i)).toBeInTheDocument();

    // Listen All 3x Travel player inline at top
    await user.click(screen.getByRole('button', { name: /Listen All 3×/i }));
    expect(await screen.findByRole('region', { name: /Travel audio player/i })).toBeInTheDocument();
  });
});
