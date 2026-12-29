import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import VoiceControls from '../components/VoiceControls';
import { TEST_VOICE_EN, TEST_VOICE_TA, getAudioSourceForText } from '../utils/tts';

describe('Drop 12: Voice Reliability & Test Voice Diagnostic', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders Test Voice button in VoiceControls and shows EN/TA status badge on click', async () => {
    const user = userEvent.setup();
    render(
      <VoiceControls
        speed="normal"
        onSpeedChange={vi.fn()}
        voiceName="neerja"
        onVoiceChange={vi.fn()}
      />,
    );

    const btn = screen.getByRole('button', { name: /Test Voice/i });
    expect(btn).toBeInTheDocument();
    await user.click(btn);

    expect(await screen.findByText(/EN .* · TA .*/)).toBeInTheDocument();
  });

  it('reports valid audio source category for EN and TA diagnostic clips', () => {
    const enSrc = getAudioSourceForText(TEST_VOICE_EN, 'en', 'neerja');
    const taSrc = getAudioSourceForText(TEST_VOICE_TA, 'ta', 'neerja');
    expect(['neural', 'browser', 'unavailable']).toContain(enSrc);
    expect(['neural', 'browser', 'no-tamil-voice', 'unavailable']).toContain(taSrc);
  });
});
