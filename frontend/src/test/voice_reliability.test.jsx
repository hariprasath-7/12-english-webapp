import { describe, expect, it, vi, beforeEach, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

import VoiceControls from '../components/VoiceControls';
import { ErrorState } from '../components/ui';
import {
  TEST_VOICE_EN,
  TEST_VOICE_TA,
  getAudioEngineLabel,
  getAudioSourceForText,
} from '../utils/tts';
import { apiFetch, ApiError } from '../services/apiClient';
import {
  clearToken,
  registerAuthExpiredHandler,
  registerTokenRefresher,
  setToken,
} from '../services/authStore';

describe('Drop 12 & 18: Voice Reliability & Universal HTML5 Audio Engine', () => {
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

  it('reports valid audio source category for EN and TA diagnostic clips and HTML5 MP3 engine', () => {
    const enSrc = getAudioSourceForText(TEST_VOICE_EN, 'en', 'neerja');
    const taSrc = getAudioSourceForText(TEST_VOICE_TA, 'ta', 'neerja');
    expect(['neural', 'browser', 'unavailable']).toContain(enSrc);
    expect(['neural', 'browser', 'no-tamil-voice', 'unavailable']).toContain(taSrc);
    expect(getAudioEngineLabel()).toBe('HTML5 MP3');
  });
});

describe('Drop 18: Admin Auth Auto-Refresh & Session Expiry UX', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    clearToken();
    registerTokenRefresher(null);
    registerAuthExpiredHandler(null);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    registerTokenRefresher(null);
    registerAuthExpiredHandler(null);
    clearToken();
  });

  it('refreshes token and retries once on 401 before succeeding', async () => {
    setToken('stale-token');
    const refresher = vi.fn().mockResolvedValue('fresh-token');
    registerTokenRefresher(refresher);

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ detail: 'Authentication required' }), { status: 401 }),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify({ ok: true }), { status: 200 }));
    globalThis.fetch = fetchMock;

    const data = await apiFetch('/admin/dashboard');
    expect(data).toEqual({ ok: true });
    expect(refresher).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(fetchMock.mock.calls[1][1].headers.Authorization).toBe('Bearer fresh-token');
  });

  it('fires auth-expired handler when 401 persists without a fresh token', async () => {
    const expiredSpy = vi.fn();
    registerTokenRefresher(vi.fn().mockResolvedValue(null));
    registerAuthExpiredHandler(expiredSpy);

    globalThis.fetch = vi
      .fn()
      .mockResolvedValue(
        new Response(JSON.stringify({ detail: 'Authentication required' }), { status: 401 }),
      );

    await expect(apiFetch('/admin/dashboard')).rejects.toBeInstanceOf(ApiError);
    expect(expiredSpy).toHaveBeenCalledTimes(1);
  });

  it('renders Sign in again button in ErrorState for 401 errors', () => {
    render(<ErrorState error={new ApiError('Authentication required', 401)} onRetry={vi.fn()} />);
    expect(screen.getByText(/session has expired/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Sign in again/i })).toHaveAttribute('href', '/login');
  });
});
