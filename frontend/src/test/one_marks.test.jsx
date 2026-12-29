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
    hint: 'bus (Noun) + stop (Verb)',
    options: ['Noun + Verb', 'Noun + Noun', 'Gerund + Noun', 'Adverb + Verb'],
  },
  {
    one_mark_id: 'om3',
    slug: 'compound-002-cat-walking',
    topic: 'compound',
    order_index: 2,
    prompt: 'cat walking',
    answer: 'Noun + Gerund',
    meaning_ta: null,
    hint: 'cat (Noun) + walking (Gerund -ing)',
    options: ['Noun + Gerund', 'Noun + Noun', 'Gerund + Noun', 'Adverb + Verb'],
  },
  {
    one_mark_id: 'om2',
    slug: 'abbr-001-cpu',
    topic: 'abbreviation',
    order_index: 1,
    prompt: 'CPU',
    answer: 'Central Processing Unit',
    meaning_ta: 'கணினி மூளை',
    group_label: 'Tech',
    hint: 'Brain of computer',
    options: [
      'Central Processing Unit',
      'Global Positioning System',
      'Light Emitting Diode',
      'Automated Teller Machine',
    ],
  },
];

describe('Drop 2: One-Marks Hub (15 PDF Topics)', () => {
  it('searches, opens a topic, flips Study card, shows related words, runs Quick Quiz, and opens Travel 3x player', async () => {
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
    await user.click(screen.getAllByRole('button', { name: /1\. Study/i })[1]);
    expect(await screen.findByRole('heading', { name: 'bus stop' })).toBeInTheDocument();

    // Related words (English + Tamil) are visible on the study card
    expect(screen.getAllByText(/Related \(EN\)/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/தொடர்புடையவை \(TA\)/i).length).toBeGreaterThan(0);

    await user.click(screen.getByText(/Tap card to see answer/i));
    expect(screen.getByText('Noun + Verb')).toBeInTheDocument();
    expect(screen.getAllByText('bus').length).toBeGreaterThan(0);
    expect(screen.getAllByText('stop').length).toBeGreaterThan(0);

    // Quick Quiz tab — select Word -> Pattern mode and verify answer
    await user.click(screen.getByRole('button', { name: /2\. Quick Quiz/i }));
    await user.click(await screen.findByRole('button', { name: /Word → Pattern/i }));
    await user.click(await screen.findByRole('button', { name: /^[A-D]\s*Noun \+ Verb$/i }));
    expect(await screen.findByText(/Correct!/i)).toBeInTheDocument();

    // Listen All 3x Travel player inline at top
    await user.click(screen.getByRole('button', { name: /Listen All 3×/i }));
    expect(await screen.findByRole('region', { name: /Travel audio player/i })).toBeInTheDocument();
  });

  it('plays the Match quiz end to end inside a topic', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/one-marks',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [{ method: 'GET', path: '/api/v1/exam/one-marks', response: MOCK_ONE_MARKS }],
    });

    expect(await screen.findByText(/One-Marks Hub \(15 PDF Topics\)/i)).toBeInTheDocument();

    // Open Compound Words -> Match tab
    await user.click(screen.getAllByRole('button', { name: /1\. Study/i })[1]);
    expect(await screen.findByRole('heading', { name: 'bus stop' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /4\. Match/i }));

    expect(await screen.findByText(/Match Quiz/i)).toBeInTheDocument();
    expect(screen.getByText(/Matched 0 \/ 2/i)).toBeInTheDocument();

    // Match bus stop -> bus (Noun) + stop (Verb), then cat walking -> cat (Noun) + walking (Gerund -ing)
    await user.click(screen.getByRole('button', { name: /^bus stop$/i }));
    await user.click(screen.getByRole('button', { name: /^bus \(Noun\) \+ stop \(Verb\)$/i }));
    expect(screen.getByText(/Matched 1 \/ 2/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /^cat walking$/i }));
    await user.click(screen.getByRole('button', { name: /^cat \(Noun\) \+ walking \(Gerund -ing\)$/i }));

    expect(await screen.findByText(/Round complete!/i)).toBeInTheDocument();
  });

  it('runs Test Mode with score card and 2-point EN+TA memory trick review', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/one-marks',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [{ method: 'GET', path: '/api/v1/exam/one-marks', response: MOCK_ONE_MARKS }],
    });

    expect(await screen.findByText(/One-Marks Hub \(15 PDF Topics\)/i)).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: /4\. Test/i })[0]);

    expect(await screen.findByText(/Question 1 \/ 1/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Submit Test/i }));
    expect(await screen.findByText(/Test Complete/i)).toBeInTheDocument();
    expect(screen.getByText(/1\. Where & how it's used/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. Easy remember trick/i)).toBeInTheDocument();
  });
});
