import { useEffect, useState } from 'react';
import { VOICE_SPEEDS, canSpeak, getSavedVoiceName, listEnglishVoices, setSavedVoiceName } from '../utils/tts';
import { cn } from '../utils/cn';

function formatVoiceLabel(voice) {
  const isIndia = voice.lang?.toLowerCase().startsWith('en-in');
  const shortName = voice.name.replace(/^Microsoft\s+/i, '').replace(/\s*-\s*English.*$/i, '');
  return isIndia ? `${shortName} (IN)` : `${shortName} (${voice.lang})`;
}

export default function VoiceControls({ speed, onSpeedChange, voiceName, onVoiceChange }) {
  const [voices, setVoices] = useState(() => listEnglishVoices());
  const [localVoice, setLocalVoice] = useState(() => voiceName ?? getSavedVoiceName());

  const activeVoice = voiceName !== undefined ? voiceName : localVoice;

  useEffect(() => {
    if (!canSpeak()) return () => {};
    const refresh = () => setVoices(listEnglishVoices());
    refresh();
    if (typeof window.speechSynthesis.addEventListener === 'function') {
      window.speechSynthesis.addEventListener('voiceschanged', refresh);
      return () => window.speechSynthesis.removeEventListener('voiceschanged', refresh);
    }
    return () => {};
  }, []);

  const handleVoiceChange = (next) => {
    setSavedVoiceName(next);
    if (onVoiceChange) onVoiceChange(next);
    else setLocalVoice(next);
  };

  return (
    <div className="flex flex-wrap items-center gap-2 sm:shrink-0 sm:flex-nowrap">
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

      {voices.length > 0 && (
        <label className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-white px-2.5 py-1 text-xs font-semibold text-ink-soft">
          <span className="sr-only">Voice accent</span>
          <select
            aria-label="Voice accent"
            value={activeVoice}
            onChange={(e) => handleVoiceChange(e.target.value)}
            className="max-w-[160px] bg-transparent text-xs font-bold text-ink focus:outline-none"
          >
            <option value="">Auto (Indian EN)</option>
            {voices.map((v) => (
              <option key={v.name} value={v.name}>
                {formatVoiceLabel(v)}
              </option>
            ))}
          </select>
        </label>
      )}
    </div>
  );
}
