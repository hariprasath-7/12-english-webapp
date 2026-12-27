import { useEffect, useState } from 'react';
import { Volume2 } from 'lucide-react';
import {
  NEURAL_VOICES,
  VOICE_SPEEDS,
  getSavedAutoPlay,
  getSavedVoiceName,
  setSavedAutoPlay,
  setSavedVoiceName,
  subscribeAudioState,
} from '../utils/tts';
import { cn } from '../utils/cn';

export default function VoiceControls({ speed, onSpeedChange, voiceName, onVoiceChange }) {
  const [localVoice, setLocalVoice] = useState(() => voiceName ?? getSavedVoiceName());
  const [autoPlay, setAutoPlay] = useState(() => getSavedAutoPlay());
  const [audioState, setAudioState] = useState({ status: 'idle', text: '' });

  const activeVoice = voiceName !== undefined ? voiceName : localVoice;

  useEffect(() => subscribeAudioState(setAudioState), []);

  const handleVoiceChange = (next) => {
    setSavedVoiceName(next);
    if (onVoiceChange) onVoiceChange(next);
    else setLocalVoice(next);
  };

  const handleAutoPlayToggle = () => {
    const next = !autoPlay;
    setAutoPlay(next);
    setSavedAutoPlay(next);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-nowrap">
      {audioState.status !== 'idle' && (
        <span
          className={cn(
            'inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold ring-1',
            audioState.status === 'loading'
              ? 'bg-sun-50 text-sun-800 ring-sun-200'
              : 'bg-mint-50 text-mint-800 ring-mint-200',
          )}
          role="status"
          aria-live="polite"
        >
          <Volume2 size={12} className="animate-pulse" aria-hidden="true" />
          {audioState.status === 'loading' ? 'Loading…' : 'Playing…'}
        </span>
      )}

      <div
        className="inline-flex items-center gap-1 rounded-xl border border-line bg-white p-1"
        role="group"
        aria-label="Voice speed"
      >
        {VOICE_SPEEDS.map((opt) => (
          <button
            key={opt.id}
            type="button"
            onClick={() => onSpeedChange(opt.id)}
            className={cn(
              'rounded-lg px-2.5 py-1 text-xs font-bold transition',
              speed === opt.id ? 'bg-brand-600 text-white' : 'text-ink-soft hover:bg-paper-deep',
            )}
          >
            {opt.label}
          </button>
        ))}
      </div>

      <label className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink-soft">
        <span className="sr-only">Teacher voice</span>
        <select
          aria-label="Teacher voice"
          value={activeVoice}
          onChange={(e) => handleVoiceChange(e.target.value)}
          className="bg-transparent text-xs font-bold text-ink focus:outline-none"
        >
          {NEURAL_VOICES.map((v) => (
            <option key={v.id} value={v.id}>
              {v.label}
            </option>
          ))}
        </select>
      </label>

      <button
        type="button"
        onClick={handleAutoPlayToggle}
        aria-pressed={autoPlay}
        title="Automatically reads words and answers when revealed"
        className={cn(
          'inline-flex items-center gap-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold transition',
          autoPlay
            ? 'border-brand-200 bg-brand-50 text-brand-700'
            : 'border-line bg-white text-ink-muted hover:bg-paper-deep',
        )}
      >
        Auto-Read: {autoPlay ? 'On' : 'Off'}
      </button>
    </div>
  );
}
