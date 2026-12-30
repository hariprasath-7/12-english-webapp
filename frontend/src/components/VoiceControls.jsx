import { useEffect, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import {
  NEURAL_VOICES,
  TEST_VOICE_EN,
  TEST_VOICE_TA,
  VOICE_SPEEDS,
  getAudioEngineLabel,
  getAudioSourceForText,
  getLastPlaybackDiagnostic,
  getSavedAutoPlay,
  getSavedVoiceName,
  idleWarmupVoice,
  setSavedAutoPlay,
  setSavedVoiceName,
  speakSequence,
  stopSpeaking,
  subscribeAudioState,
  unlockAudio,
} from '../utils/tts';
import { cn } from '../utils/cn';

export default function VoiceControls({ speed, onSpeedChange, voiceName, onVoiceChange }) {
  const [localVoice, setLocalVoice] = useState(() => voiceName ?? getSavedVoiceName());
  const [autoPlay, setAutoPlay] = useState(() => getSavedAutoPlay());
  const [audioState, setAudioState] = useState({ status: 'idle', text: '', source: '', warning: '', error: '' });
  const [diag, setDiag] = useState('');

  const activeVoice = voiceName !== undefined ? voiceName : localVoice;

  useEffect(() => subscribeAudioState(setAudioState), []);
  useEffect(() => {
    idleWarmupVoice(activeVoice);
  }, [activeVoice]);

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

  const handleTestVoice = () => {
    unlockAudio();
    const engine = getAudioEngineLabel();
    const enSrc = getAudioSourceForText(TEST_VOICE_EN, 'en', activeVoice);
    const taSrc = getAudioSourceForText(TEST_VOICE_TA, 'ta', activeVoice);
    const enLabel = enSrc === 'neural' ? `EN ✓ ${engine}` : enSrc === 'browser' ? 'EN Backup TTS' : 'EN Off';
    const taLabel =
      taSrc === 'neural'
        ? `TA ✓ ${engine}`
        : taSrc === 'no-tamil-voice'
          ? 'TA Missing'
          : taSrc === 'browser'
            ? 'TA Backup TTS'
            : 'TA Off';
    setDiag(`${enLabel} · ${taLabel}`);
    speakSequence(
      [
        { text: TEST_VOICE_EN, lang: 'en' },
        { text: TEST_VOICE_TA, lang: 'ta' },
      ],
      { speed, voiceName: activeVoice },
    ).then(() => {
      const live = getLastPlaybackDiagnostic();
      if (live.error) {
        setDiag(`${enLabel} · ${taLabel} · Err: ${live.error}`);
      } else if (live.engine) {
        setDiag(`EN ✓ ${live.engine} · TA ✓ ${live.engine}`);
      }
    });
  };

  return (
    <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-wrap sm:justify-end">
      {audioState.status !== 'idle' && (
        <button
          type="button"
          onClick={() => stopSpeaking()}
          className={cn(
            'inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-extrabold ring-1 transition',
            audioState.status === 'loading'
              ? 'bg-sun-50 text-sun-800 ring-sun-300 hover:bg-sun-100'
              : 'bg-rose-50 text-rose-700 ring-rose-300 hover:bg-rose-100',
          )}
          role="status"
          aria-live="polite"
          aria-label="Stop reading"
          title="Stop reading"
        >
          <Square size={10} className="fill-current" aria-hidden="true" />
          {audioState.status === 'loading' ? 'Loading… Stop' : 'Stop Reading'}
        </button>
      )}

      {audioState.warning && (
        <span
          className="inline-flex items-center rounded-full bg-rose-50 px-2.5 py-1 text-[11px] font-bold text-rose-700 ring-1 ring-rose-200"
          role="status"
        >
          {audioState.warning}
        </span>
      )}

      {diag && (
        <span className="inline-flex items-center rounded-full bg-paper px-2.5 py-1 text-[11px] font-bold text-ink-soft ring-1 ring-line">
          {diag}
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

      <button
        type="button"
        onClick={handleTestVoice}
        title="Test English and Tamil voice audio"
        className="inline-flex items-center gap-1 rounded-xl border border-line bg-white px-2.5 py-1.5 text-xs font-bold text-ink-soft transition hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
      >
        <Volume2 size={13} aria-hidden="true" /> Test Voice
      </button>
    </div>
  );
}
