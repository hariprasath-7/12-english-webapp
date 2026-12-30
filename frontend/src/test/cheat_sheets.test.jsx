import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';

import CheatSheetsPage from '../pages/student/CheatSheetsPage';

vi.mock('../utils/tts', async (importOriginal) => {
  const actual = await importOriginal();
  return { ...actual, speakText: vi.fn(), speakTamil: vi.fn(), stopSpeaking: vi.fn() };
});

describe('Visual Cheat Sheets revision hub', () => {
  it('renders all 12 story scenes, One-Mark rule cards, Writing formats & filters sections', async () => {
    const user = userEvent.setup();
    render(
      <MemoryRouter>
        <CheatSheetsPage />
      </MemoryRouter>,
    );

    expect(screen.getByText(/Two Gentlemen of Verona/i)).toBeInTheDocument();
    expect(screen.getByText(/Incident of the French Camp/i)).toBeInTheDocument();
    expect(screen.getByText(/Clap & Count Syllables/i)).toBeInTheDocument();
    expect(screen.getByText(/Visual Format Map/i)).toBeInTheDocument();

    // Filter down to 6 Poems only
    await user.click(screen.getByRole('button', { name: /6 Poems/i }));
    expect(screen.queryByText(/Two Gentlemen of Verona/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Ulysses/i)).toBeInTheDocument();
  });
});
