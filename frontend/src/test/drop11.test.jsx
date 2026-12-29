import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import MatchQuiz from '../components/MatchQuiz';
import PartsOfSpeechSheet, { CompoundColorSplit } from '../components/PartsOfSpeechSheet';
import SpellingDictationQuiz from '../components/SpellingDictationQuiz';
import { parseCompoundParts } from '../data/partsOfSpeech';

vi.mock('../utils/tts', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    speakText: vi.fn(),
    speakTamil: vi.fn(),
    stopSpeaking: vi.fn(),
  };
});

describe('Drop 11: Match next-section button, Compound POS visual sheet & Spelling Dictation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows primary in-card Next Section button inside MatchQuiz Round complete box', async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();
    render(
      <MatchQuiz
        pairs={[
          { id: '1', left: 'CPU', right: 'Central Processing Unit' },
          { id: '2', left: 'LED', right: 'Light Emitting Diode' },
        ]}
        roundSize={2}
        seedPrefix="d11-test"
        onNextSection={onNext}
        nextSectionLabel="Done! Continue to 5. Test Mode →"
      />,
    );

    await user.click(screen.getByRole('button', { name: 'CPU' }));
    await user.click(screen.getByRole('button', { name: 'Central Processing Unit' }));
    await user.click(screen.getByRole('button', { name: 'LED' }));
    await user.click(screen.getByRole('button', { name: 'Light Emitting Diode' }));

    const nextBtn = await screen.findByRole('button', { name: /Done! Continue to 5\. Test Mode/i });
    expect(nextBtn).toBeInTheDocument();
    await user.click(nextBtn);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('renders all 6 Parts of Speech visual cards with images and parses compound splits', () => {
    render(<PartsOfSpeechSheet speed="normal" voiceName="neerja" />);
    expect(screen.getByAltText('Noun illustration')).toHaveAttribute('src', '/images/pos/noun.jpg');
    expect(screen.getByAltText('Verb illustration')).toHaveAttribute('src', '/images/pos/verb.jpg');
    expect(screen.getByAltText('Gerund (-ing) illustration')).toHaveAttribute('src', '/images/pos/gerund.jpg');
    expect(screen.getByAltText('Adjective illustration')).toHaveAttribute('src', '/images/pos/adjective.jpg');
    expect(screen.getByAltText('Adverb illustration')).toHaveAttribute('src', '/images/pos/adverb.jpg');
    expect(screen.getByAltText('Preposition illustration')).toHaveAttribute('src', '/images/pos/preposition.jpg');

    const parsed = parseCompoundParts('tooth (Noun) + ache (Verb)');
    expect(parsed).toEqual([
      { text: 'tooth', role: 'noun', roleLabel: 'Noun' },
      { text: 'ache', role: 'verb', roleLabel: 'Verb' },
    ]);
    render(<CompoundColorSplit parts={parsed} />);
    expect(screen.getByText('tooth')).toBeInTheDocument();
    expect(screen.getByText('ache')).toBeInTheDocument();
  });

  it('repeats wrong spellings until typed right and enforces Exam Strict case sensitivity', async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();
    render(
      <SpellingDictationQuiz
        items={[{ id: 'w1', word: 'IELTS', clueTa: 'வெளிநாட்டு ஆங்கிலத் தேர்வு' }]}
        onNextSection={onNext}
        nextSectionLabel="Done! Next Topic →"
      />,
    );

    // Switch to Exam Strict (case-sensitive)
    await user.click(screen.getByRole('button', { name: /Exam Strict/i }));

    const input = screen.getByLabelText('Type the spelling');
    await user.type(input, 'ielts');
    await user.click(screen.getByRole('button', { name: /Check Spelling/i }));
    expect(await screen.findByText(/will repeat in this set/i)).toBeInTheDocument();

    // Next Word brings back IELTS again!
    await user.click(screen.getByRole('button', { name: /Next Word/i }));
    await user.type(screen.getByLabelText('Type the spelling'), 'IELTS');
    await user.click(screen.getByRole('button', { name: /Check Spelling/i }));
    expect(await screen.findByText(/Correct spelling!/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Next Word/i }));
    const doneBtn = await screen.findByRole('button', { name: /Done! Next Topic/i });
    await user.click(doneBtn);
    expect(onNext).toHaveBeenCalledTimes(1);
  });
});
