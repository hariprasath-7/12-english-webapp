import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Lightbulb, RotateCcw, Volume2, XCircle } from 'lucide-react';

import { Badge, Button, Card, Input, ProgressBar } from './ui';
import { formatAcronymForSpeech, preloadAudioPriority, speakAcronym, speakTamil, speakText, stopSpeaking } from '../utils/tts';
import { getItemInsight } from '../data/oneMarkInsights';
import { cn } from '../utils/cn';

function chunkArray(arr, size = 5) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

function normalizeEasy(str) {
  return String(str || '')
    .toLowerCase()
    .replace(/['’`\-.,()]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function buildWordDiff(typed, expected, strict) {
  const expWords = String(expected || '').trim().split(/\s+/).filter(Boolean);
  const typedWords = String(typed || '').trim().split(/\s+/).filter(Boolean);
  const typedNormSet = new Set(typedWords.map((w) => (strict ? w : normalizeEasy(w))));
  return expWords.map((w, idx) => {
    const got = typedWords[idx] ?? '';
    const okPos = strict ? got === w : normalizeEasy(got) === normalizeEasy(w);
    const okAnywhere = typedNormSet.has(strict ? w : normalizeEasy(w));
    return { word: w, ok: okPos || okAnywhere, exact: okPos, idx };
  });
}

function buildCharDiff(typed, expected, strict) {
  const exp = String(expected || '').trim();
  const got = String(typed || '').trim();
  const maxLen = Math.max(exp.length, got.length);
  const out = [];
  for (let i = 0; i < maxLen; i += 1) {
    const expCh = exp[i] ?? '';
    const gotCh = got[i] ?? '';
    const ok = strict ? gotCh === expCh : gotCh.toLowerCase() === expCh.toLowerCase();
    out.push({ expCh, gotCh, ok, idx: i });
  }
  return out;
}

/**
 * 2-Way Abbreviations Typing & Recall quiz (NO blind audio dictation!).
 *  - Mixed (50/50 default) | Full -> Short (type acronym) | Short -> Full (type full form)
 *  - Visible prompt with crisp letter-by-letter acronym audio (`speakAcronym`)
 *  - Word-by-word diff for Full Form answers, letter-by-letter diff for Short Form answers
 *  - Sets of 5 with automatic repeat-wrong loop + big in-card "Done! Continue to..." button
 */
export default function AbbreviationTypeQuiz({
  items = [],
  speed,
  voiceName,
  onMastered,
  onNextSection,
  nextSectionLabel = 'Done! Continue to Compound Words →',
}) {
  const sets = useMemo(() => chunkArray(items, 5), [items]);
  const [setIdx, setSetIdx] = useState(0);
  const [directionMode, setDirectionMode] = useState('mixed'); // 'mixed' | 'full_to_short' | 'short_to_full'
  const [strictMode, setStrictMode] = useState('easy'); // 'easy' | 'strict'

  const buildQueue = (list, dirMode) =>
    (list || []).map((item, i) => ({
      item,
      dir: dirMode === 'mixed' ? (i % 2 === 0 ? 'full_to_short' : 'short_to_full') : dirMode,
    }));

  const currentSet = sets[setIdx] || [];
  const [queue, setQueue] = useState(() => buildQueue(currentSet, directionMode));
  const [mastered, setMastered] = useState(0);
  const [retries, setRetries] = useState(0);
  const [typed, setTyped] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState(null);

  useEffect(() => {
    const itemsToWarm = [];
    for (const q of [queue[0], queue[1]]) {
      const it = q?.item;
      if (!it) continue;
      if (it.prompt) {
        itemsToWarm.push({ text: formatAcronymForSpeech(it.prompt), lang: 'en' });
        itemsToWarm.push({ text: it.prompt, lang: 'en' });
      }
      if (it.answer) itemsToWarm.push({ text: it.answer, lang: 'en' });
      if (it.meaning_ta) itemsToWarm.push({ text: it.meaning_ta, lang: 'ta' });
    }
    if (itemsToWarm.length) preloadAudioPriority(itemsToWarm, { voiceName });
  }, [queue, voiceName]);

  const reset = (nextSetIdx = setIdx, nextDir = directionMode) => {
    stopSpeaking();
    setSetIdx(nextSetIdx);
    setDirectionMode(nextDir);
    setQueue(buildQueue(sets[nextSetIdx] || [], nextDir));
    setMastered(0);
    setRetries(0);
    setTyped('');
    setShowHint(false);
    setResult(null);
  };

  if (!items.length) {
    return (
      <Card className="p-6 text-center text-sm font-bold text-ink-soft">
        No abbreviations available in this section yet.
      </Card>
    );
  }

  const current = queue[0];

  if (!current) {
    const hasNextSet = setIdx + 1 < sets.length;
    return (
      <Card className="border-mint-200 bg-mint-50 p-6 text-center">
        <CheckCircle2 className="mx-auto text-mint-600" size={38} aria-hidden="true" />
        <h3 className="mt-2 text-lg font-extrabold text-ink">
          Set {setIdx + 1} Complete! ({currentSet.length}/{currentSet.length})
        </h3>
        <p className="mt-1 text-sm font-semibold text-ink-soft">
          {retries === 0
            ? 'Awesome recall — zero retries!'
            : `All ${currentSet.length} abbreviations typed right! (${retries} ${retries === 1 ? 'retry' : 'retries'})`}
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {hasNextSet && <Button onClick={() => reset(setIdx + 1, directionMode)}>Next: Set {setIdx + 2} →</Button>}
          {onNextSection && (
            <Button variant={hasNextSet ? 'secondary' : 'primary'} onClick={onNextSection}>
              {nextSectionLabel}
            </Button>
          )}
          <Button variant="ghost" onClick={() => reset(setIdx, directionMode)}>
            <RotateCcw size={14} aria-hidden="true" /> Practice Again
          </Button>
        </div>
      </Card>
    );
  }

  const { item, dir } = current;
  const isFullToShort = dir === 'full_to_short';
  const promptText = isFullToShort ? item.answer : item.prompt;
  const expected = isFullToShort ? item.prompt : item.answer;
  const isStrict = strictMode === 'strict';
  const insight = getItemInsight(item);

  const hintText = isFullToShort
    ? `Starts with "${expected.slice(0, 1)}" · ${expected.length} letters`
    : `First letters: ${expected
        .split(/\s+/)
        .map((w) => `${w[0]}${'_'.repeat(Math.max(0, Math.min(3, w.length - 1)))}`)
        .join(' ')}`;

  const handleSubmit = (e) => {
    if (e) e.preventDefault();
    if (result) {
      stopSpeaking();
      if (result.correct) {
        onMastered?.(item.slug);
        setMastered((m) => m + 1);
        setQueue((q) => q.slice(1));
      } else {
        setQueue((q) => [...q.slice(1), current]);
      }
      setTyped('');
      setShowHint(false);
      setResult(null);
      return;
    }

    const cleanTyped = typed.trim();
    if (!cleanTyped) return;

    const correct = isStrict
      ? cleanTyped === expected
      : normalizeEasy(cleanTyped) === normalizeEasy(expected);

    if (!correct) setRetries((r) => r + 1);
    setResult({ correct, expected, typed: cleanTyped });
    if (isFullToShort) speakAcronym(expected, { speed });
    else speakText(expected, { speed, voiceName });
  };

  return (
    <div className="space-y-3">
      {/* Direction toggle + Strictness toggle */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-1 rounded-xl border border-line bg-white p-1">
          {[
            { id: 'mixed', label: 'Mixed (50/50)' },
            { id: 'full_to_short', label: 'Full → Short' },
            { id: 'short_to_full', label: 'Short → Full' },
          ].map((d) => (
            <button
              key={d.id}
              type="button"
              onClick={() => reset(setIdx, d.id)}
              className={cn(
                'rounded-lg px-2.5 py-1.5 text-xs font-extrabold transition',
                directionMode === d.id ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink',
              )}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl border border-line bg-white p-1">
            <button
              type="button"
              onClick={() => setStrictMode('easy')}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-extrabold transition',
                strictMode === 'easy' ? 'bg-mint-600 text-white' : 'text-ink-soft hover:text-ink',
              )}
            >
              Easy
            </button>
            <button
              type="button"
              onClick={() => setStrictMode('strict')}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-extrabold transition',
                strictMode === 'strict' ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink',
              )}
            >
              Exam Strict
            </button>
          </div>
          <span className="text-xs font-bold text-ink-muted">
            {mastered} / {currentSet.length} Done · {queue.length} left
          </span>
        </div>
      </div>

      {/* Set pills */}
      {sets.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {sets.map((_s, idx) => (
            <button
              key={`abbr-type-set-${idx}`}
              type="button"
              onClick={() => reset(idx, directionMode)}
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
            <Badge tone={isFullToShort ? 'brand' : 'sun'}>
              {isFullToShort ? 'Type the Short Form (Acronym)' : 'Type the Full Form'}
            </Badge>
            {item.group_label && <Badge tone="neutral">{item.group_label}</Badge>}
            {isStrict && <Badge tone="rose">Exact Case</Badge>}
          </div>
          {!isStrict && !result && (
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="inline-flex items-center gap-1 rounded-full bg-sun-50 px-3 py-1 text-xs font-extrabold text-sun-800 ring-1 ring-sun-200 hover:bg-sun-100"
            >
              <Lightbulb size={13} aria-hidden="true" /> {showHint ? 'Hide Hint' : 'Show Hint'}
            </button>
          )}
        </div>

        {/* Visible Question Prompt */}
        <div className="space-y-2.5 rounded-2xl border border-line bg-paper/70 p-4 text-center sm:p-5">
          <p className="text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
            {isFullToShort ? 'Full Form Given' : 'Short Form (Acronym) Given'}
          </p>
          <h2
            className={cn(
              'font-extrabold tracking-tight text-ink',
              isFullToShort ? 'text-xl sm:text-2xl' : 'text-3xl tracking-widest sm:text-4xl',
            )}
          >
            {promptText}
          </h2>
          <div className="flex flex-wrap justify-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                isFullToShort
                  ? speakText(promptText, { speed, voiceName })
                  : speakAcronym(promptText, { speed })
              }
            >
              <Volume2 size={15} aria-hidden="true" />
              {isFullToShort ? 'Read Full Form' : 'Read Letters (A·B·C)'}
            </Button>
            {item.hint && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => speakText(item.hint, { speed, voiceName })}
              >
                <Volume2 size={14} aria-hidden="true" /> Clue
              </Button>
            )}
          </div>
          {showHint && !isStrict && (
            <p className="text-xs font-extrabold text-brand-700">{hintText}</p>
          )}
        </div>

        {/* Typing form */}
        <form onSubmit={handleSubmit} className="space-y-3">
          <Input
            autoComplete="off"
            spellCheck={false}
            disabled={Boolean(result)}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            placeholder={
              isFullToShort
                ? 'Type the short form here...'
                : 'Type the full form here...'
            }
            className={cn(
              'text-center font-extrabold',
              isFullToShort ? 'text-xl uppercase tracking-widest' : 'text-base',
            )}
            aria-label={isFullToShort ? 'Type the short form' : 'Type the full form'}
          />

          {result && (
            <div
              className={cn(
                'space-y-2.5 rounded-2xl border-2 p-4 text-center',
                result.correct ? 'border-mint-300 bg-mint-50' : 'border-rose-300 bg-rose-50',
              )}
            >
              <div className="flex items-center justify-center gap-2 text-base font-extrabold">
                {result.correct ? (
                  <>
                    <CheckCircle2 size={20} className="text-mint-600" />
                    <span className="text-mint-900">Correct!</span>
                  </>
                ) : (
                  <>
                    <XCircle size={20} className="text-rose-600" />
                    <span className="text-rose-800">Not quite — it will come back in this set!</span>
                  </>
                )}
              </div>

              {!result.correct && isFullToShort && (
                <div className="flex flex-wrap justify-center gap-1 font-mono text-sm font-extrabold">
                  {buildCharDiff(result.typed, result.expected, isStrict).map((c) => (
                    <span
                      key={c.idx}
                      className={cn(
                        'min-w-[26px] rounded-lg px-1.5 py-0.5',
                        c.ok ? 'bg-mint-200 text-mint-900' : 'bg-rose-200 text-rose-900',
                      )}
                    >
                      {c.expCh || '·'}
                    </span>
                  ))}
                </div>
              )}

              {!result.correct && !isFullToShort && (
                <div className="flex flex-wrap justify-center gap-1.5 text-xs font-extrabold">
                  {buildWordDiff(result.typed, result.expected, isStrict).map((w) => (
                    <span
                      key={`${w.word}-${w.idx}`}
                      className={cn(
                        'rounded-lg px-2 py-1',
                        w.ok ? 'bg-mint-200 text-mint-900' : 'bg-rose-200 text-rose-900',
                      )}
                    >
                      {w.ok ? '✓ ' : '✗ '}
                      {w.word}
                    </span>
                  ))}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-center gap-2 pt-1 text-sm font-extrabold text-ink">
                <span>
                  {item.prompt} = <span className="text-mint-800">{item.answer}</span>
                </span>
                <button
                  type="button"
                  onClick={() => speakAcronym(item.prompt, { speed })}
                  className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-brand-700 ring-1 ring-line"
                >
                  A·B·C
                </button>
                <button
                  type="button"
                  onClick={() => speakText(item.answer, { speed, voiceName })}
                  className="rounded-lg bg-white px-2 py-0.5 text-[11px] font-bold text-mint-800 ring-1 ring-line"
                >
                  Full
                </button>
              </div>

              {insight?.whyTa && (
                <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-ink-soft">
                  <span className="font-tamil">{insight.whyTa}</span>
                  <button
                    type="button"
                    onClick={() => speakTamil(insight.whyTa, { speed })}
                    className="shrink-0 rounded bg-white px-1.5 py-0.5 text-[10px] font-bold text-sun-800 ring-1 ring-sun-200"
                  >
                    தமிழ்
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="flex justify-center">
            <Button type="submit" size="lg" className="min-w-[200px]">
              {result ? 'Next →' : 'Check Answer'}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  );
}
