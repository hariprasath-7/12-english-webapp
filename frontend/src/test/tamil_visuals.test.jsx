import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import OneMarkVisualGuide from '../components/OneMarkVisualGuide';
import WritingLayoutDiagram from '../components/WritingLayoutDiagram';
import { InteractiveTamilText, LessonVisualBanner, TamilClueButton } from '../components/TamilReadingHelper';
import { lookupTamilWord } from '../data/tamilWordGlossary';
import { getPoemVisual, getProseVisual } from '../data/lessonVisuals';

vi.mock('../utils/tts', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, speakText: vi.fn(), speakTamil: vi.fn(), stopSpeaking: vi.fn() };
});

describe('Tamil-Medium & Visual Learning Helpers', () => {
  it('looks up words and simple inflections in the pure-Tamil glossary', () => {
    expect(lookupTamilWord('cautious')?.pron).toBe('காஷஸ்');
    expect(lookupTamilWord('strawberries')?.ta).toContain('ஸ்ட்ராபெர்ரி');
    expect(lookupTamilWord('Cautious!')?.ta).toBe('எச்சரிக்கையான');
  });

  it('opens tap-to-translate Tamil meaning popup when Read in Tamil is enabled', async () => {
    const user = userEvent.setup();
    render(<InteractiveTamilText text="The cautious boy smiled." enabled={true} />);
    await user.click(screen.getByRole('button', { name: /cautious/i }));
    expect(await screen.findByRole('dialog', { name: /Tamil meaning for cautious/i })).toBeInTheDocument();
    expect(screen.getByText('எச்சரிக்கையான')).toBeInTheDocument();
  });

  it('renders One-Mark visual rule cards with exact topic keys', () => {
    const { rerender } = render(<OneMarkVisualGuide topic="syllabification" />);
    expect(screen.getByText(/Clap & Count Syllables/i)).toBeInTheDocument();
    rerender(<OneMarkVisualGuide topic="relative_pronoun" />);
    expect(screen.getByText(/Easy Relative Pronoun Picker/i)).toBeInTheDocument();
    rerender(<OneMarkVisualGuide topic="idiom" />);
    expect(screen.getByText(/Hidden Meaning Picture/i)).toBeInTheDocument();
  });

  it('switches WritingLayoutDiagram formats cleanly', async () => {
    const user = userEvent.setup();
    render(<WritingLayoutDiagram />);
    expect(screen.getByText(/SCHOOL NAME/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Bio-Data/i }));
    expect(screen.getByText(/QUALIFICATION TABLE/i)).toBeInTheDocument();
  });

  it('returns story-scene banners for Prose Units 1-6 and Poems 1-6', () => {
    const p1 = getProseVisual(1);
    expect(p1?.image).toBe('/images/lessons/prose-1.jpg');
    render(<LessonVisualBanner visual={p1} />);
    expect(screen.getByText(p1.titleTa)).toBeInTheDocument();
    expect(getPoemVisual(6)?.title).toBe('Incident of the French Camp');
  });

  it('toggles pure Tamil clue pill open and closed cleanly', async () => {
    const user = userEvent.setup();
    render(<TamilClueButton clueTa="சரியான விடையைத் தேர்ந்தெடுக்கவும்." />);
    expect(screen.queryByText('சரியான விடையைத் தேர்ந்தெடுக்கவும்.')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Tamil Clue/i }));
    expect(await screen.findByText('சரியான விடையைத் தேர்ந்தெடுக்கவும்.')).toBeInTheDocument();
  });

  it('supports hoverMode word click popup even when inline Tamil tags are off', async () => {
    const user = userEvent.setup();
    render(<InteractiveTamilText text="The doctor covets her furniture." enabled={false} hoverMode={true} />);
    await user.click(screen.getByRole('button', { name: 'covets' }));
    expect(await screen.findByRole('dialog', { name: /Tamil meaning for covets/i })).toBeInTheDocument();
    expect(screen.getByText(/பேராசைப்படுகிறார்/)).toBeInTheDocument();
  });
});
