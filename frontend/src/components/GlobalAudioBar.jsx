import { useEffect, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';

import { stopSpeaking, subscribeAudioState } from '../utils/tts';
import { cn } from '../utils/cn';

/**
 * Sleek global floating Stop pill shown whenever ANY audio is loading or playing
 * anywhere in the student app — so kids can always silence long readings in 1 tap.
 */
export default function GlobalAudioBar() {
  const [state, setState] = useState({ status: 'idle', text: '' });

  useEffect(() => subscribeAudioState(setState), []);

  if (state.status === 'idle') return null;

  return (
    <div
      className="fixed right-4 bottom-20 z-50 flex items-center gap-2 rounded-full border border-ink/15 bg-ink px-3.5 py-2 text-white shadow-2xl md:right-28 md:bottom-5 print:hidden"
      role="status"
      aria-live="polite"
    >
      <Volume2 size={14} className="shrink-0 animate-pulse text-sun-400" aria-hidden="true" />
      <span className="text-xs font-bold whitespace-nowrap">
        {state.status === 'loading' ? 'Loading…' : 'Reading…'}
      </span>
      <button
        type="button"
        onClick={() => stopSpeaking()}
        className={cn(
          'inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-500 px-2.5 py-1 text-[11px] font-extrabold text-white transition hover:bg-rose-600',
        )}
        aria-label="Stop all audio"
      >
        <Square size={9} className="fill-current" aria-hidden="true" /> Stop
      </button>
    </div>
  );
}
