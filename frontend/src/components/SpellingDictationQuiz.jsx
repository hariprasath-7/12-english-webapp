import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, HelpCircle, Lightbulb, RotateCcw, Volume2, XCircle } from 'lucide-react';

import { Badge, Button, Card, Input, ProgressBar } from './ui';
import { preloadAudioPriority, speakTamil, speakText, stopSpeaking } from '../utils/tts';
import { cn } from '../utils/cn';

function chunkArray(arr, size = 5) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function buildCharDiff(typed, expected, strict) {
  const maxLen = Math.max(typed.length, expected.length);
  const chars = [];
  for (let i = 0; i < maxLen; i += 1) {
    const expCh = expected[i] ?? '';
    const gotCh = typed[i] ?? '';
    const ok = strict ? gotCh === expCh : gotCh.toLowerCase() === expCh.toLowerCase();
    chars.push({ expCh, gotCh, ok, idx: i });
  }
  return chars;
}

function maskLengthHint(word, revealedCount = 0) {
  let shown = 0;
  return String(word)
    .split('')
    .map((ch) => {
      if (ch === ' ' || ch === '-' || ch === '.') return ch === ' ' ? '  ' : ch;
      if (shown < revealedCount) {
        shown += 1;
        return ch;
      }
      return '_';
    })
    .join(' ');
}

/**
 * Reusable Listen & Type Spelling Dictation Quiz.
 *
 * - Sets of 5 words with automatic repeat-wrong loop until every word is typed right.
 * - Two difficulty modes: Easy (ignore capitals, letter hint) vs Exam Strict (case-sensitive, no hints).
 * - Character-by-character diff when misspelled.
 * - Big primary "Done! Continue to <Next Section> →" button right inside the completion card.
 *
 * props:
 *  - items: [{ id, word, clueTa?, hintEn?, label? }]
 *  - speed, voiceName
 *  - onMastered?: (id) => void
 *  - onNextSection?: () => void
 *  - nextSectionLabel?: string
 */
export default function SpellingDictationQuiz({
  items = [],
  speed,
  voiceName,
  onMastered,
  onNextSection,
  nextSectionLabel = 'Done! Continue to Next Section →',
}) {
  const sets = useMemo(() => chunkArray(items, 5), [items]);
  const [setIdx, setSetIdx] = useState(0);
  const currentSet = sets[setIdx] || [];
  const [mode, setMode] = useState('easy'); // 'easy' | 'strict'
  const [queue, setQueue] = useState(() => currentSet);
  const [mastered, setMastered] = useState(0);
  const [mistakes, setMistakes] = useState(0);
  const [typed, setTyped] = useState('');
  const [revealedLetters, setRevealedLetters] = useState(0);
  const [result, setResult] = useState(null); // { correct, expected, typed }

  const current = queue[0];

  useEffect(() => {
    const items = [];
    for (const it of [queue[0], queue[1]]) {
      if (!it) continue;
      if (it.word) items.push({ text: it.word, lang: 'en' });
      if (it.clueTa) items.push({ text: it.clueTa, lang: 'ta' });
    }
    if (items.length) preloadAudioPriority(items, { voiceName });
  }, [queue, voiceName]);

  const resetForSet = (idx) => {
    stopSpeaking();
    setSetIdx(idx);
    setQueue(sets[idx] || []);
    setMastered(0);
    setMistakes(0);
    setTyped('');
    setRevealedLetters(0);
    setResult(null);
  };

  if (!items.length) {
    return (
      <Card className="p-6 text-center text-sm font-bold text-ink-soft">
        No spelling words available in this section yet.
      </Card>
    );
  }

  if (!current) {
    const hasNextSet = setIdx + 1 < sets.length;
    return (
      <Card className="border-mint-200 bg-mint-50 p-6 text-center">
        <CheckCircle2 className="mx-auto text-mint-600" size={38} aria-hidden="true" />
        <h3 className="mt-2 text-lg font-extrabold text-ink">
          Set {setIdx + 1} Spelling Mastered! ({currentSet.length}/{currentSet.length})
        </h3>
        <p className="mt-1 text-sm font-semibold text-ink-soft">
          {mistakes === 0
            ? 'Perfect spelling — zero mistakes!'
            : `Great job finishing every word! (${mistakes} ${mistakes === 1 ? 'retry' : 'retries'})`}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {hasNextSet && (
            <Button onClick={() => resetForSet(setIdx + 1)}>Next: Set {setIdx + 2} →</Button>
          )}
          {onNextSection && (
            <Button variant={hasNextSet ? 'secondary' : 'primary'} onClick={onNextSection}>
              {nextSectionLabel}
            </Button>
          )}
          <Button variant="ghost" onClick={() => resetForSet(setIdx)}>
            <RotateCcw size={14} aria-hidden="true" /> Practice Again
          </Button>
        </div>
      </Card>
    );
  }

  const expected = String(current.word || '').trim();
  const isStrict = mode === 'strict';

  const checkSpelling = (e) => {
    if (e) e.preventDefault();
    if (result) {
      // Advance queue
      stopSpeaking();
      if (result.correct) {
        onMastered?.(current.id);
        setMastered((m) => m + 1);
        setQueue((q) => q.slice(1));
      } else {
        // Repeat wrong word automatically at the end of the set!
        setQueue((q) => [...q.slice(1), current]);
      }
      setTyped('');
      setRevealedLetters(0);
      setResult(null);
      return;
    }

    const cleanTyped = typed.trim();
    if (!cleanTyped) return;

    const correct = isStrict ? cleanTyped === expected : cleanTyped.toLowerCase() === expected.toLowerCase();
    if (!correct) setMistakes((m) => m + 1);
    setResult({ correct, expected, typed: cleanTyped });
    speakText(expected, { speed, voiceName });
  };

  return (
    <div className="space-y-3">
      {/* Mode toggle + Set pills */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="inline-flex rounded-xl border border-line bg-white p-1">
          <button
            type="button"
            onClick={() => setMode('easy')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
              mode === 'easy' ? 'bg-mint-600 text-white' : 'text-ink-soft hover:text-ink',
            )}
          >
            Easy (Hints + Any Case)
          </button>
          <button
            type="button"
            onClick={() => setMode('strict')}
            className={cn(
              'rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
              mode === 'strict' ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink',
            )}
          >
            Exam Strict (Case-Sensitive)
          </button>
        </div>

        <span className="text-xs font-bold text-ink-muted">
          {mastered} / {currentSet.length} Mastered · {queue.length} left
        </span>
      </div>

      {sets.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {sets.map((_s, idx) => (
            <button
              key={`sp-set-${idx}`}
              type="button"
              onClick={() => resetForSet(idx)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-extrabold transition',
                idx === setIdx ? 'bg-brand-600 text-white' : 'border border-line bg-white text-ink-soft',
              )}
            >
              Set {idx + 1}
            </button>
          ))}
        </div>
      )}

      <ProgressBar value={currentSet.length ? (mastered / currentSet.length) * 100 : 0} />

      <Card className="space-y-4 p-5 sm:p-7">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">Listen &amp; Type</Badge>
            {current.label && <Badge tone="neutral">{current.label}</Badge>}
            {isStrict && <Badge tone="rose">Case-Sensitive</Badge>}
          </div>
          {!isStrict && !result && (
            <button
              type="button"
              onClick={() => setRevealedLetters((c) => Math.min(expected.length, c + 1))}
              className="inline-flex items-center gap-1 rounded-full bg-sun-50 px-3 py-1 text-xs font-extrabold text-sun-800 ring-1 ring-sun-200 hover:bg-sun-100"
            >
              <Lightbulb size={13} aria-hidden="true" /> Letter Hint ({revealedLetters})
            </button>
          )}
        </div>

        {/* Audio buttons */}
        <div className="flex flex-wrap items-center justify-center gap-2.5 py-2">
          <Button
            onClick={() => speakText(expected, { speed: 'slow', voiceName })}
            className="min-w-[140px]"
          >
            <Volume2 size={17} aria-hidden="true" /> Play Slow
          </Button>
          <Button
            variant="secondary"
            onClick={() => speakText(expected, { speed: 'normal', voiceName })}
            className="min-w-[140px]"
          >
            <Volume2 size={17} aria-hidden="true" /> Play Normal
          </Button>
        </div>

        {/* Tamil clue + English hint (word is hidden!) */}
        <div className="space-y-1.5 rounded-2xl border border-line bg-paper p-3.5 text-center">
          {current.clueTa ? (
            <div className="flex items-center justify-center gap-2">
              <p className="font-tamil text-sm font-bold text-ink">{current.clueTa}</p>
              <button
                type="button"
                onClick={() => speakTamil(current.clueTa, { speed })}
                className="rounded-lg bg-white p-1 text-sun-800 ring-1 ring-sun-200"
                aria-label="Listen Tamil clue"
              >
                <Volume2 size={12} aria-hidden="true" />
              </button>
            </div>
          ) : (
            <p className="text-xs font-semibold text-ink-soft">
              <HelpCircle size={13} className="mr-1 inline" aria-hidden="true" />
              Listen carefully and type the exact spelling below.
            </p>
          )}
          {current.hintEn && !result && (
            <p className="text-xs font-semibold text-ink-muted">{current.hintEn}</p>
          )}
          {!isStrict && !result && (
            <p className="mt-1 font-mono text-base font-extrabold tracking-widest text-brand-700">
              {maskLengthHint(expected, revealedLetters)}
            </p>
          )}
        </div>

        {/* Input Form */}
        <form onSubmit={checkSpelling} className="space-y-3">
          <Input
            autoComplete="off"
            spellCheck={false}
            disabled={Boolean(result)}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder="Type the spelling here..."
            className="text-center text-lg font-extrabold tracking-wide"
            aria-label="Type the spelling"
          />

          {result && (
            <div
              className={cn(
                'space-y-2 rounded-2xl border-2 p-4 text-center',
                result.correct ? 'border-mint-300 bg-mint-50' : 'border-rose-300 bg-rose-50',
              )}
            >
              <div className="flex items-center justify-center gap-2 text-base font-extrabold">
                {result.correct ? (
                  <>
                    <CheckCircle2 size={20} className="text-mint-600" />
                    <span className="text-mint-900">Correct spelling!</span>
                  </>
                ) : (
                  <>
                    <XCircle size={20} className="text-rose-600" />
                    <span className="text-rose-800">Not quite — it will repeat in this set!</span>
                  </>
                )}
              </div>

              {!result.correct && (
                <div className="space-y-1.5">
                  <p className="text-xs font-bold text-ink-muted">Letter check:</p>
                  <div className="flex flex-wrap justify-center gap-1 font-mono text-sm font-extrabold">
                    {buildCharDiff(result.typed, result.expected, isStrict).map((c) => (
                      <span
                        key={c.idx}
                        className={cn(
                          'min-w-[24px] rounded-lg px-1.5 py-0.5',
                          c.ok ? 'bg-mint-200 text-mint-900' : 'bg-rose-200 text-rose-900',
                        )}
                      >
                        {c.expCh || '·'}
                      </span>
                    ))}
                  </div>
                  <p className="text-sm font-extrabold text-ink">
                    Correct: <span className="text-mint-800">{result.expected}</span>
                  </p>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-center">
            <Button type="submit" size="lg" className="min-w-[200px]">
              {result ? 'Next Word →' : 'Check Spelling'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
