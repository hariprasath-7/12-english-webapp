import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import AbbreviationTypeQuiz from '../components/AbbreviationTypeQuiz';
import { formatAcronymForSpeech } from '../utils/tts';

vi.mock('../utils/tts', async (importOriginal) => {
  const actual = await importOriginal();
  return {
    ...actual,
    speakText: vi.fn(),
    speakTamil: vi.fn(),
    speakAcronym: vi.fn(),
    stopSpeaking: vi.fn(),
  };
});

const SAMPLE_ITEMS = [
  {
    slug: 'abbr-ielts',
    topic: 'abbreviation',
    prompt: 'IELTS',
    answer: 'International English Language Testing System',
    group_label: 'Exam',
    hint: 'English test abroad',
  },
  {
    slug: 'abbr-gst',
    topic: 'abbreviation',
    prompt: 'GST',
    answer: 'Goods and Service Tax',
    group_label: 'Tax',
    hint: 'One nation one tax',
  },
];

describe('Drop 14: AbbreviationTypeQuiz & letter-by-letter acronym speech', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('formats acronyms letter-by-letter for crystal-clear speech', () => {
    expect(formatAcronymForSpeech('IELTS')).toBe('I, E, L, T, S');
    expect(formatAcronymForSpeech('tnpsc')).toBe('T, N, P, S, C');
  });

  it('tests Full -> Short typing with repeat-wrong loop and Easy case-insensitive check', async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();
    render(
      <AbbreviationTypeQuiz
        items={[SAMPLE_ITEMS[0]]}
        speed="normal"
        voiceName="neerja"
        onNextSection={onNext}
        nextSectionLabel="Done! Continue to Compound Words →"
      />,
    );

    // Mixed index 0 starts with Full -> Short (and placeholder MUST NOT leak IELTS!)
    expect(screen.getByText('International English Language Testing System')).toBeInTheDocument();
    expect(screen.getByLabelText('Type the short form').getAttribute('placeholder')).not.toMatch(/IELTS/i);
    await user.type(screen.getByLabelText('Type the short form'), 'ILTS');
    await user.click(screen.getByRole('button', { name: /Check Answer/i }));
    expect(await screen.findByText(/will come back in this set/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Next →/i }));
    await user.type(screen.getByLabelText('Type the short form'), 'ielts');
    await user.click(screen.getByRole('button', { name: /Check Answer/i }));
    expect(await screen.findByText(/Correct!/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Next →/i }));
    const doneBtn = await screen.findByRole('button', { name: /Done! Continue to Compound Words/i });
    await user.click(doneBtn);
    expect(onNext).toHaveBeenCalledTimes(1);
  });

  it('switches to Short -> Full mode and shows word-by-word diff when missed', async () => {
    const user = userEvent.setup();
    render(<AbbreviationTypeQuiz items={[SAMPLE_ITEMS[1]]} speed="normal" voiceName="neerja" />);

    await user.click(screen.getByRole('button', { name: /Short → Full/i }));
    expect(screen.getByText('GST')).toBeInTheDocument();

    await user.type(screen.getByLabelText('Type the full form'), 'Goods and Wrong Tax');
    await user.click(screen.getByRole('button', { name: /Check Answer/i }));
    expect(await screen.findByText(/✓ Goods/i)).toBeInTheDocument();
    expect(screen.getByText(/✗ Service/i)).toBeInTheDocument();
    expect(screen.getByText(/✓ Tax/i)).toBeInTheDocument();
  });
});
