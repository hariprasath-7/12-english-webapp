import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp, STUDENT_PROFILE } from './utils';

const PARAGRAPHS = [
  {
    paragraph_id: 'p1',
    slug: 'poem-the-castle',
    category: 'poem',
    question_no: 'Q.42 · Poem 1',
    order_index: 1,
    title: 'The Castle',
    author: 'Edwin Muir',
    prompt: 'How safe was the castle?',
    moral: null,
    moral_ta: null,
    best_score: null,
    completed_steps: [],
    bullets: [
      {
        en: 'The soldiers were confident.',
        ta: 'வீரர்கள் நம்பிக்கையுடன் இருந்தனர்.',
        keywords: ['confident'],
        blank_word: 'confident',
        blank_options: ['confident', 'sad', 'weak', 'lazy'],
      },
      {
        en: 'Betrayal caused the fall.',
        ta: 'துரோகம் வீழ்ச்சிக்குக் காரணம்.',
        keywords: ['Betrayal'],
        blank_word: 'Betrayal',
        blank_options: ['Betrayal', 'Music', 'Rain', 'Food'],
      },
    ],
  },
];

function examRoutes() {
  return [
    { method: 'GET', path: '/api/v1/exam/paragraphs', response: PARAGRAPHS },
    {
      method: 'POST',
      path: '/api/v1/exam/attempts/batch',
      response: ({ body }) => ({ saved: (body?.attempts || []).length }),
    },
  ];
}

describe('Phase 1 Exam Practice: 5-Mark Paragraphs', () => {
  it('runs Story Cards -> Fill Keyword -> Put in Order -> 5-Mark Self-Check', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/paragraphs',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: examRoutes(),
    });

    expect(await screen.findByText('The Castle')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /1\. Story/i }));

    // Step 1: Story Cards with Tamil + Magic Keywords
    expect(await screen.findByText('வீரர்கள் நம்பிக்கையுடன் இருந்தனர்.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /got it/i }));
    expect(await screen.findByText('துரோகம் வீழ்ச்சிக்குக் காரணம்.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /got it/i }));

    // Step 2: Fill Keyword
    await user.click(await screen.findByRole('button', { name: /Next: 2\. Fill Keyword/i }));
    await user.click(await screen.findByRole('button', { name: /hint \(தமிழ்\)/i }));
    expect(await screen.findByText(/தமிழ் குறிப்பு:/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /confident/i }));
    await user.click(screen.getByRole('button', { name: /^Next$/i }));
    await user.click(screen.getByRole('button', { name: /Betrayal/i }));
    await user.click(screen.getByRole('button', { name: /Finish step/i }));

    // Step 3: Put in Order
    await user.click(await screen.findByRole('button', { name: /Next: 3\. Put in Order/i }));
    await user.click(screen.getByRole('button', { name: 'The soldiers were confident.' }));
    await user.click(screen.getByRole('button', { name: 'Betrayal caused the fall.' }));
    await user.click(screen.getByRole('button', { name: /Check Order/i }));
    expect(await screen.findByText(/Perfect story order!/i)).toBeInTheDocument();

    // Step 4: 5-Mark Self-Check
    await user.click(screen.getByRole('button', { name: /Next: 4\. 5-Mark Check/i }));
    await user.click(screen.getByRole('button', { name: /Reveal key points/i }));
    await user.click(screen.getByText('வீரர்கள் நம்பிக்கையுடன் இருந்தனர்.'));
    await user.click(screen.getByText('துரோகம் வீழ்ச்சிக்குக் காரணம்.'));
    await user.click(screen.getByRole('button', { name: /Save my score \(5\/5\)/i }));
    expect(await screen.findByText(/Saved! You scored 5 \/ 5 marks!/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Done · Back to list/i })).toBeInTheDocument();
  });
});
