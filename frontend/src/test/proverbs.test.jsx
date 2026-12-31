import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import ProverbsPage from '../pages/student/ProverbsPage';
import GlobalAudioBar from '../components/GlobalAudioBar';
import { PROVERBS } from '../data/writingGuides';
import { stopSpeaking } from '../utils/tts';

vi.mock('../utils/tts', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    speakText: vi.fn(),
    speakTamil: vi.fn(),
    speakAnswerThenTamil: vi.fn(),
    stopSpeaking: vi.fn(),
    preloadAudioPriority: vi.fn(),
  };
});

describe('Proverbs Hub (PYQ 2022-2024 + Study/Blank/Scramble/Match)', () => {
  it('contains all 12 official PYQ board proverbs among 35 total', () => {
    expect(PROVERBS.length).toBe(35);
    const pyq = PROVERBS.filter((p) => Boolean(p.pyqYear));
    expect(pyq.length).toBe(12);
    expect(pyq.some((p) => /bare words buy no barley/i.test(p.proverb))).toBe(true);
    expect(pyq.some((p) => /justice delayed is justice denied/i.test(p.proverb))).toBe(true);
  });

  it('filters PYQ Board proverbs, plays Fill-in-Blank, and switches to Un-Scramble', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <ProverbsPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Proverbs Hub/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /PYQ Board \(12\)/i }));
    expect(await screen.findByText(/2023 Board/i)).toBeInTheDocument();

    // Switch to Fill Blank (PYQ)
    await user.click(screen.getByRole('button', { name: /2\. Fill Blank/i }));
    expect(await screen.findByText(/Brevity is the ______ of wit/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'soul' }));
    expect(await screen.findByText(/Correct!/i)).toBeInTheDocument();

    // Switch to Un-Scramble (Q.38)
    await user.click(screen.getByRole('button', { name: /3\. Un-Scramble/i }));
    expect(await screen.findByText(/Tap the words in the right order/i)).toBeInTheDocument();
  });

  it('GlobalAudioBar stays hidden when idle', () => {
    const { container } = render(<GlobalAudioBar />);
    expect(container.firstChild).toBeNull();
    expect(stopSpeaking).not.toHaveBeenCalled();
  });
});
