import { useEffect, useRef, useState } from 'react';
import { Headphones, Pause, Play, Repeat, SkipBack, SkipForward, X } from 'lucide-react';
import { speakTextAsync, stopSpeaking } from '../utils/tts';
import { getTamilPronunciation } from '../utils/pronunciationTa';
import { cn } from '../utils/cn';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Hands-free Travel / Listen-All audio player.
 * Speaks each item sequentially: Word -> Synonym/Opposite -> Tamil meaning -> Example sentence.
 * Supports lock-screen / earphone controls via navigator.mediaSession.
 */
export default function TravelAudioPlayer({ title, items, speed, onClose }) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [includeTamil, setIncludeTamil] = useState(true);
  const [includeExample, setIncludeExample] = useState(true);
  const [activeStage, setActiveStage] = useState('word'); // 'word' | 'answer' | 'tamil' | 'example'

  const runIdRef = useRef(0);
  const current = items[index] || null;
  const total = items.length;

  // Bind earphone / lock-screen MediaSession controls
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('mediaSession' in navigator) || !current) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: `${current.word} → ${current.answerLabel}`,
        artist: `Padikkalam 12 · ${title}`,
        album: `${index + 1} of ${total}`,
      });
      navigator.mediaSession.setActionHandler('play', () => setPlaying(true));
      navigator.mediaSession.setActionHandler('pause', () => {
        stopSpeaking();
        setPlaying(false);
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => {
        stopSpeaking();
        setIndex((i) => (i - 1 + total) % total);
        setPlaying(true);
      });
      navigator.mediaSession.setActionHandler('nexttrack', () => {
        stopSpeaking();
        setIndex((i) => (i + 1) % total);
        setPlaying(true);
      });
    } catch {
      // Ignore unsupported MediaSession API implementations.
    }
  }, [current, index, total, title]);

  useEffect(() => () => stopSpeaking(), []);

  // Main sequential playback loop
  useEffect(() => {
    if (!playing || !current || total === 0) return () => {};
    const myRun = runIdRef.current + 1;
    runIdRef.current = myRun;
    const cancelled = () => runIdRef.current !== myRun;

    (async () => {
      // 1. Word
      setActiveStage('word');
      await speakTextAsync(current.word, { speed });
      if (cancelled()) return;
      await sleep(350);
      if (cancelled()) return;

      // 2. Synonym / Opposite answer(s)
      const answers =
        Array.isArray(current.answerList) && current.answerList.length > 0
          ? current.answerList
          : current.answerSpeech
            ? [current.answerSpeech]
            : [];
      for (const ans of answers) {
        setActiveStage('answer');
        await speakTextAsync(ans, { speed });
        if (cancelled()) return;
        await sleep(300);
        if (cancelled()) return;
      }

      // 3. Tamil meaning
      if (includeTamil && current.meaningTa) {
        setActiveStage('tamil');
        await speakTextAsync(current.meaningTa, { speed, lang: 'ta' });
        if (cancelled()) return;
        await sleep(350);
        if (cancelled()) return;
      }

      // 4. Example sentence
      if (includeExample && current.exampleEn) {
        setActiveStage('example');
        await speakTextAsync(current.exampleEn, { speed });
        if (cancelled()) return;
        await sleep(550);
        if (cancelled()) return;
      }

      // Auto-advance to next word
      if (index < total - 1) {
        setIndex(index + 1);
      } else if (loop) {
        setIndex(0);
      } else {
        setPlaying(false);
        setActiveStage('word');
      }
    })();

    return () => {
      runIdRef.current += 1;
      stopSpeaking();
    };
  }, [playing, index, total, current, speed, includeTamil, includeExample, loop]);

  if (!current) return null;

  const handleTogglePlay = () => {
    if (playing) {
      runIdRef.current += 1;
      stopSpeaking();
      setPlaying(false);
    } else {
      setPlaying(true);
    }
  };

  const handlePrev = () => {
    runIdRef.current += 1;
    stopSpeaking();
    setIndex((i) => (i - 1 + total) % total);
    setPlaying(true);
  };

  const handleNext = () => {
    runIdRef.current += 1;
    stopSpeaking();
    setIndex((i) => (i + 1) % total);
    setPlaying(true);
  };

  const handleClose = () => {
    runIdRef.current += 1;
    stopSpeaking();
    onClose();
  };

  const wordTa = getTamilPronunciation(current.word);

  return (
    <div
      className="fixed inset-x-3 bottom-20 z-50 mx-auto max-w-2xl rounded-2xl border border-white/15 bg-ink p-3.5 text-white shadow-2xl md:bottom-5"
      role="region"
      aria-label="Travel audio player"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sun-400 text-ink">
            <Headphones size={16} aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-[11px] font-bold text-sun-400">
              Travel Mode · {title} · {index + 1} / {total}
            </p>
            <p className="truncate text-sm font-extrabold sm:text-base">
              <span className={cn(activeStage === 'word' && 'text-sun-300 underline decoration-sun-400')}>
                {current.word}
              </span>
              {wordTa && <span className="font-tamil ml-1 text-xs font-semibold text-white/70">({wordTa})</span>}
              <span className="mx-1.5 text-white/40">→</span>
              <span className={cn(activeStage === 'answer' ? 'text-mint-300 underline' : 'text-mint-400')}>
                {current.answerLabel}
              </span>
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleClose}
          className="shrink-0 rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white"
          aria-label="Close travel player"
        >
          <X size={16} />
        </button>
      </div>

      {includeTamil && current.meaningTa && (
        <p
          className={cn(
            'font-tamil mt-1.5 truncate text-xs',
            activeStage === 'tamil' ? 'font-bold text-sun-300' : 'text-white/70',
          )}
        >
          {current.meaningTa}
        </p>
      )}

      {includeExample && current.exampleEn && (
        <p
          className={cn(
            'mt-0.5 truncate text-xs',
            activeStage === 'example' ? 'font-semibold text-white' : 'text-white/55',
          )}
        >
          {current.exampleEn}
        </p>
      )}

      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handlePrev}
            className="rounded-xl bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Previous word"
          >
            <SkipBack size={15} />
          </button>
          <button
            type="button"
            onClick={handleTogglePlay}
            className="inline-flex items-center gap-1.5 rounded-xl bg-sun-400 px-3.5 py-2 text-xs font-extrabold text-ink hover:bg-sun-300"
            aria-label={playing ? 'Pause travel audio' : 'Play travel audio'}
          >
            {playing ? <Pause size={15} /> : <Play size={15} />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={handleNext}
            className="rounded-xl bg-white/10 p-2 text-white hover:bg-white/20"
            aria-label="Next word"
          >
            <SkipForward size={15} />
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => setIncludeTamil((v) => !v)}
            className={cn(
              'rounded-lg px-2 py-1 transition',
              includeTamil ? 'bg-white/18 text-white' : 'bg-white/5 text-white/45',
            )}
          >
            Tamil
          </button>
          <button
            type="button"
            onClick={() => setIncludeExample((v) => !v)}
            className={cn(
              'rounded-lg px-2 py-1 transition',
              includeExample ? 'bg-white/18 text-white' : 'bg-white/5 text-white/45',
            )}
          >
            Example
          </button>
          <button
            type="button"
            onClick={() => setLoop((v) => !v)}
            className={cn(
              'inline-flex items-center gap-1 rounded-lg px-2 py-1 transition',
              loop ? 'bg-sun-400/20 text-sun-300' : 'bg-white/5 text-white/45',
            )}
            aria-pressed={loop}
          >
            <Repeat size={12} aria-hidden="true" /> Loop
          </button>
        </div>
      </div>
    </div>
  );
}
