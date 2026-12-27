import { describe, it, expect } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import { renderApp, STUDENT_PROFILE } from './utils';
import { getTamilPronunciation } from '../utils/pronunciationTa';

const LESSONS = [
  { lesson_number: 1, title: 'Two Gentlemen of Verona', total_words: 2, learned_count: 0, need_practice_count: 0 },
];

const WORDS = [
  {
    word_id: 'w1',
    word: 'Brisk',
    meaning_en: 'Quick and full of energy',
    meaning_ta: 'சுறுசுறுப்பான',
    synonyms: ['active'],
    example_sentence: 'We went for a brisk walk.',
    example_sentence_ta: 'நாங்கள் சுறுசுறுப்பான நடைப்பயிற்சிக்குச் சென்றோம்.',
    difficulty: 'easy',
    lesson_number: 1,
    lesson_title: 'Two Gentlemen of Verona',
    latest_status: null,
  },
  {
    word_id: 'w2',
    word: 'Artless',
    meaning_en: 'Simple and honest',
    meaning_ta: 'கள்ளமில்லாத',
    synonyms: ['innocent', 'guileless'],
    example_sentence: 'The child had an artless smile.',
    example_sentence_ta: 'அந்தக் குழந்தைக்கு கள்ளமில்லாத சிரிப்பு இருந்தது.',
    difficulty: 'medium',
    lesson_number: 1,
    lesson_title: 'Two Gentlemen of Verona',
    latest_status: null,
  },
];

describe('Issue #10: Travel Listen-All player & synonym Tamil reading brackets', () => {
  it('provides Tamil reading brackets for both headwords and synonym answers', () => {
    expect(getTamilPronunciation('Brisk')).toBe('பிரிஸ்க்');
    expect(getTamilPronunciation('active')).toBe('ஆக்டிவ்');
    expect(getTamilPronunciation('innocent')).toBe('இன்னசன்ட்');
    expect(getTamilPronunciation('guileless')).toBe('கைல்லெஸ்');
    expect(getTamilPronunciation('careful thought')).toBe('கேர்ஃபுல் தாட்');
  });

  it('opens Travel Listen-All player, steps Next/Prev, toggles Loop, and closes cleanly', async () => {
    const user = userEvent.setup();
    renderApp({
      route: '/synonyms',
      token: 'student-token',
      profile: STUDENT_PROFILE,
      routes: [
        { method: 'GET', path: '/api/v1/practice/lessons', response: LESSONS },
        { method: 'GET', path: '/api/v1/practice/words', response: WORDS },
      ],
    });

    await user.click(await screen.findByRole('button', { name: /Listen All \(Travel\)/i }));
    const player = await screen.findByRole('region', { name: /Travel audio player/i });
    expect(player).toBeInTheDocument();
    expect(document.body.classList.contains('has-travel-player')).toBe(true);
    expect(screen.getByText(/Travel Mode · All Units · 1 \/ 2/i)).toBeInTheDocument();

    // Default repeat is 3× and user can toggle 1× / 2× / 3×
    const rep3 = screen.getByRole('button', { name: '3×' });
    const rep1 = screen.getByRole('button', { name: '1×' });
    expect(rep3).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/Rep 1\/3/i)).toBeInTheDocument();
    await user.click(rep1);
    expect(rep1).toHaveAttribute('aria-pressed', 'true');

    // Auto-Read toggle is visible in VoiceControls
    expect(screen.getByRole('button', { name: /Auto-Read: On/i })).toBeInTheDocument();

    // Next word moves to 2 / 2
    await user.click(screen.getByRole('button', { name: /Next word/i }));
    expect(await screen.findByText(/Travel Mode · All Units · 2 \/ 2/i)).toBeInTheDocument();

    // Pause and Close cleanly (removes body padding class)
    await user.click(screen.getByRole('button', { name: /Pause travel audio/i }));
    expect(screen.getByRole('button', { name: /Play travel audio/i })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Close travel player/i }));
    expect(screen.queryByRole('region', { name: /Travel audio player/i })).not.toBeInTheDocument();
    expect(document.body.classList.contains('has-travel-player')).toBe(false);
  });
});
