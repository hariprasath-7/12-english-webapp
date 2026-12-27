import { useEffect, useRef, useState } from 'react';
import { Headphones, Pause, Play, Repeat, SkipBack, SkipForward, X } from 'lucide-react';
import { speakTextAsync, stopSpeaking } from '../utils/tts';
import { getTamilPronunciation } from '../utils/pronunciationTa';
import { cn } from '../utils/cn';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

const REPEAT_OPTIONS = [1, 2, 3];

/**
 * Full-width docked Travel / Listen-All audio player.
 * - Docks cleanly along the bottom edge (beside sidebar on desktop, above bottom nav on mobile)
 *   and adds `has-travel-player` to <body> so content gets automatic bottom padding.
 * - Repeats Word -> Answer `repeatCount` times (default 3x: "brisk, active · brisk, active · brisk, active"),
 *   then speaks Tamil meaning and Example sentence once before advancing.
 * - Supports lock-screen / earphone controls via navigator.mediaSession.
 */
export default function TravelAudioPlayer({
  title,
  items,
  speed,
  voiceName,
  defaultRepeat = 3,
  showRepeatToggle = true,
  onClose,
}) {
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [loop, setLoop] = useState(true);
  const [repeatCount, setRepeatCount] = useState(defaultRepeat);
  const [currentRep, setCurrentRep] = useState(1);
  const [includeTamil, setIncludeTamil] = useState(true);
  const [includeExample, setIncludeExample] = useState(true);
  const [activeStage, setActiveStage] = useState('word'); // 'word' | 'answer' | 'tamil' | 'example'

  const runIdRef = useRef(0);
  const current = items[index] || null;
  const total = items.length;

  // Give <main> extra bottom padding so the docked bar never covers Unit cards or buttons
  useEffect(() => {
    if (typeof document === 'undefined') return () => {};
    document.body.classList.add('has-travel-player');
    return () => {
      document.body.classList.remove('has-travel-player');
    };
  }, []);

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

  // Main sequential playback loop with 1x / 2x / 3x Word->Answer repetition
  useEffect(() => {
    if (!playing || !current || total === 0) return () => {};
    const myRun = runIdRef.current + 1;
    runIdRef.current = myRun;
    const cancelled = () => runIdRef.current !== myRun;
    const speechOpts = voiceName ? { speed, voiceName } : { speed };

    (async () => {
      const answers =
        Array.isArray(current.answerList) && current.answerList.length > 0
          ? current.answerList
          : current.answerSpeech
            ? [current.answerSpeech]
            : [];

      const reps = Math.max(1, repeatCount);
      for (let rep = 1; rep <= reps; rep += 1) {
        if (cancelled()) return;
        setCurrentRep(rep);

        // 1. Word / Question
        setActiveStage('word');
        await speakTextAsync(current.word, speechOpts);
        if (cancelled()) return;
        await sleep(260);
        if (cancelled()) return;

        // 2. Synonym / Opposite / Answer
        for (const ans of answers) {
          setActiveStage('answer');
          await speakTextAsync(ans, speechOpts);
          if (cancelled()) return;
          await sleep(240);
          if (cancelled()) return;
        }

        if (rep < reps) {
          await sleep(320);
          if (cancelled()) return;
        }
      }

      // 3. Tamil meaning (spoken once)
      if (includeTamil && current.meaningTa) {
        setActiveStage('tamil');
        await speakTextAsync(current.meaningTa, { speed, lang: 'ta' });
        if (cancelled()) return;
        await sleep(320);
        if (cancelled()) return;
      }

      // 4. Example sentence (spoken once)
      if (includeExample && current.exampleEn) {
        setActiveStage('example');
        await speakTextAsync(current.exampleEn, speechOpts);
        if (cancelled()) return;
        await sleep(480);
        if (cancelled()) return;
      }

      // Auto-advance to next item
      if (index < total - 1) {
        setIndex(index + 1);
      } else if (loop) {
        setIndex(0);
      } else {
        setPlaying(false);
        setActiveStage('word');
        setCurrentRep(1);
      }
    })();

    return () => {
      runIdRef.current += 1;
      stopSpeaking();
    };
  }, [playing, index, total, current, speed, voiceName, repeatCount, includeTamil, includeExample, loop]);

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
    setCurrentRep(1);
    setIndex((i) => (i - 1 + total) % total);
    setPlaying(true);
  };

  const handleNext = () => {
    runIdRef.current += 1;
    stopSpeaking();
    setCurrentRep(1);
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
      className="fixed inset-x-0 bottom-[64px] z-40 border-t border-white/15 bg-ink/98 text-white shadow-[0_-8px_28px_rgba(15,23,42,0.28)] backdrop-blur-md md:bottom-0 md:left-64"
      role="region"
      aria-label="Travel audio player"
    >
      <div className="mx-auto max-w-5xl px-3 py-2.5 sm:px-6 sm:py-3">
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-4">
          {/* Top / Left: Active word + answer + Tamil/Example */}
          <div className="flex min-w-0 flex-1 items-start gap-2 pr-8 lg:items-center lg:pr-0">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-sun-400 text-ink">
                <Headphones size={16} aria-hidden="true" />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                  <span className="truncate text-sun-400">
                    Travel Mode · {title} · {index + 1} / {total}
                  </span>
                  {repeatCount > 1 && (
                    <span className="rounded-full bg-sun-400/20 px-1.5 py-0.5 text-[10px] font-extrabold text-sun-300">
                      Rep {currentRep}/{repeatCount}
                    </span>
                  )}
                </div>
                <p className="truncate text-sm font-extrabold">
                  <span className={cn(activeStage === 'word' && 'text-sun-300 underline decoration-sun-400')}>
                    {current.word}
                  </span>
                  {wordTa && <span className="font-tamil ml-1 text-xs font-semibold text-white/70">({wordTa})</span>}
                  <span className="mx-1.5 text-white/40">→</span>
                  <span className={cn(activeStage === 'answer' ? 'text-mint-300 underline' : 'text-mint-400')}>
                    {current.answerLabel}
                  </span>
                </p>
                {includeTamil && current.meaningTa && (
                  <p
                    className={cn(
                      'font-tamil truncate text-[11px]',
                      activeStage === 'tamil' ? 'font-bold text-sun-300' : 'text-white/65',
                    )}
                  >
                    {current.meaningTa}
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* Bottom / Right: Transport + Repeat + Toggles */}
          <div className="flex flex-wrap items-center justify-between gap-2 lg:shrink-0 lg:justify-end">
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
                className="inline-flex items-center gap-1.5 rounded-xl bg-sun-400 px-3.5 py-1.5 text-xs font-extrabold text-ink hover:bg-sun-300"
                aria-label={playing ? 'Pause travel audio' : 'Play travel audio'}
              >
                {playing ? <Pause size={14} /> : <Play size={14} />}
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
              {showRepeatToggle && (
                <div
                  className="inline-flex items-center rounded-lg bg-white/8 p-0.5"
                  role="group"
                  aria-label="Repeat each word"
                >
                  {REPEAT_OPTIONS.map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => {
                        setRepeatCount(n);
                        setCurrentRep(1);
                      }}
                      className={cn(
                        'rounded-md px-2 py-0.5 text-[11px] font-extrabold transition',
                        repeatCount === n ? 'bg-sun-400 text-ink' : 'text-white/60 hover:text-white',
                      )}
                      aria-pressed={repeatCount === n}
                    >
                      {n}×
                    </button>
                  ))}
                </div>
              )}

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

              <button
                type="button"
                onClick={handleClose}
                className="absolute top-2.5 right-2.5 shrink-0 rounded-lg p-1.5 text-white/60 hover:bg-white/10 hover:text-white lg:static"
                aria-label="Close travel player"
              >
                <X size={16} />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
