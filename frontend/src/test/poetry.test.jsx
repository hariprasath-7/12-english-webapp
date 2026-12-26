import { describe, expect, it } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp, STUDENT_PROFILE } from './utils';

const MOCK_POETRY = [
  {
    poetry_id: 'p1-qa-1',
    slug: 'p1-qa-1',
    poem_number: 1,
    poem_title: 'The Castle',
    poet: 'Edwin Muir',
    item_type: 'qa',
    order_index: 1,
    stanza_label: 'a',
    prompt_line: 'All through the summer at ease we lay',
    question: "Who does 'we' refer to?",
    answer: "'We' refers to soldiers.",
    answer_ta: "'We' என்பது கோட்டை வீரர்களைக் குறிக்கிறது.",
    keywords: ['soldiers'],
    options: [
      "'We' refers to soldiers.",
      "'We' refers to farmers.",
      "'We' refers to mowers.",
      "'We' refers to enemies.",
    ],
    answer_chunks: ["'We' refers to", 'soldiers.'],
    clue_tip: null,
    clue_tip_ta: null,
    completed_steps: [],
    correct_count: 0,
    wrong_count: 0,
  },
  {
    poetry_id: 'p1-fig-1',
    slug: 'p1-fig-1',
    poem_number: 1,
    poem_title: 'The Castle',
    poet: 'Edwin Muir',
    item_type: 'figure',
    order_index: 2,
    stanza_label: 'Poetic Device',
    prompt_line: 'Grew thin and treacherous as air',
    question: 'Which figure of speech is used in this line?',
    answer: 'Simile',
    answer_ta: "'like' அல்லது 'as' வந்தால் Simile.",
    keywords: ['as air'],
    options: ['Simile', 'Metaphor', 'Personification', 'Alliteration'],
    answer_chunks: ['Simile'],
    clue_tip: "Comparison using 'like' or 'as' → Simile.",
    clue_tip_ta: "'like' அல்லது 'as' வந்தால் Simile.",
    completed_steps: [],
    correct_count: 0,
    wrong_count: 0,
  },
  {
    poetry_id: 'p1-erc-1',
    slug: 'p1-erc-1',
    poem_number: 1,
    poem_title: 'The Castle',
    poet: 'Edwin Muir',
    item_type: 'erc',
    order_index: 3,
    stanza_label: 'Q.31–33 ERC',
    prompt_line: 'turret, gold, citadel',
    question: 'Spot the poem & poet from these clue words:',
    answer: 'The Castle — Edwin Muir',
    answer_ta: 'வீரர்கள் கோட்டையின் வலிமையை மட்டுமே நம்பினர்.',
    keywords: ['turret', 'gold', 'citadel', 'mowers', 'foothold'],
    options: [
      'The Castle — Edwin Muir',
      'Ulysses — Alfred Tennyson',
      'Our Casuarina Tree — Toru Dutt',
      'A Father to his Son — Carl Sandburg',
    ],
    answer_chunks: ['Poem: The Castle', 'Poet: Edwin Muir'],
    clue_tip: 'Betrayal from within caused the castle fall.',
    clue_tip_ta: 'வீரர்கள் கோட்டையின் வலிமையை மட்டுமே நம்பினர்.',
    completed_steps: [],
    correct_count: 0,
    wrong_count: 0,
  },
];

function poetryRoutes() {
  return [
    { method: 'GET', path: '/api/v1/exam/poetry', response: MOCK_POETRY },
    {
      method: 'POST',
      path: '/api/v1/exam/attempts/batch',
      response: ({ body }) => ({ saved: (body?.attempts || []).length }),
    },
  ];
}

describe('Phase 1 Poetry: Q&A, Figures of Speech & ERC Trick', () => {
  it('shows poem card, Cheat Sheet, Easy Card -> Quick MCQ -> Build Answer -> Figures -> ERC', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/poetry',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: poetryRoutes(),
    });

    expect(await screen.findByText('The Castle')).toBeInTheDocument();

    // Cheat sheet toggle
    await user.click(screen.getByRole('button', { name: /Cheat Sheet/i }));
    expect(screen.getByText(/10-Second Clue Trick/i)).toBeInTheDocument();

    // Enter Poem 1 Q&A
    await user.click(screen.getByRole('button', { name: /1\. Q&A/i }));
    expect(await screen.findByText("Who does 'we' refer to?")).toBeInTheDocument();

    // Flip Easy Card and mark Got It
    await user.click(screen.getByText(/Tap to see Answer/i));
    expect(screen.getByText(/soldiers/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Got It/i }));
    expect(await screen.findByText(/All 1 cards learned/i)).toBeInTheDocument();

    // Quick MCQ -> answer right
    await user.click(screen.getByRole('button', { name: /Start Quick MCQ/i }));
    await user.click(await screen.findByRole('button', { name: /'We' refers to soldiers\./i }));
    expect(await screen.findByText(/Correct!/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Finish/i }));

    // Build Answer step
    await user.click(screen.getByRole('button', { name: /Next: Build Answer/i }));
    await user.click(screen.getByRole('button', { name: "'We' refers to" }));
    await user.click(screen.getByRole('button', { name: 'soldiers.' }));
    await user.click(screen.getByRole('button', { name: /Check Answer/i }));
    expect(await screen.findByText(/Perfect!/i)).toBeInTheDocument();

    // Figures of Speech tab
    await user.click(screen.getByRole('button', { name: /Figures \(1\)/i }));
    await user.click(await screen.findByRole('button', { name: /Simile/i }));
    expect(await screen.findByText(/Correct!/i)).toBeInTheDocument();

    // ERC Trick tab
    await user.click(screen.getByRole('button', { name: /ERC Trick \(1\)/i }));
    expect(await screen.findByText('citadel')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'The Castle — Edwin Muir' }));
    await waitFor(() => {
      expect(screen.getByText(/Correct! The Castle — Edwin Muir/i)).toBeInTheDocument();
    });
  });
});
