import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, Link2, RotateCcw, XCircle } from 'lucide-react';

import { Alert, Button, Card, ProgressBar } from './ui';
import { preloadAudioPriority, speakText, stopSpeaking } from '../utils/tts';
import { cn } from '../utils/cn';
import { seededShuffle } from '../utils/oneMarkQuiz';

function chunkBalanced(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  if (out.length > 1 && out[out.length - 1].length === 1) {
    const last = out.pop();
    out[out.length - 1] = [...out[out.length - 1], ...last];
  }
  return out;
}

function derangedShuffle(list, seed) {
  const arr = seededShuffle(list, seed);
  if (arr.length < 2) return arr;
  // Guarantee NO card sits in the exact same row as its matching left card!
  for (let i = 0; i < arr.length; i += 1) {
    if (arr[i].id === list[i]?.id) {
      const swapIdx = (i + 1) % arr.length;
      [arr[i], arr[swapIdx]] = [arr[swapIdx], arr[i]];
    }
  }
  return arr;
}

function MatchRound({
  roundPairs,
  extraRightPool,
  roundKey,
  roundNumber,
  totalRounds,
  hasNextRound,
  onNextRound,
  onNextSection,
  nextSectionLabel = 'Done! Continue to Next Section →',
  onReplay,
  speed,
  voiceName,
  onMatched,
  onRoundComplete,
  leftLabel,
  rightLabel,
  rightLang,
}) {
  const [selectedLeftId, setSelectedLeftId] = useState(null);
  const [selectedRightId, setSelectedRightId] = useState(null);
  const [matchedIds, setMatchedIds] = useState(() => new Set());
  const [matchedRightKeys, setMatchedRightKeys] = useState(() => new Set());
  const [wrongPair, setWrongPair] = useState(null); // { leftId, rightId }
  const [feedback, setFeedback] = useState('');
  const [mistakes, setMistakes] = useState(0);
  const [showHints, setShowHints] = useState(false);

  useEffect(() => () => stopSpeaking(), []);

  const leftCards = useMemo(() => seededShuffle(roundPairs, `${roundKey}-left`), [roundPairs, roundKey]);
  const rightCards = useMemo(() => {
    const usedRights = new Set(roundPairs.map((p) => p.right.toLowerCase()));
    const extras = seededShuffle(
      (extraRightPool || []).filter((p) => p && !usedRights.has(p.right.toLowerCase())),
      `${roundKey}-extras`,
    ).slice(0, 2);
    const base = derangedShuffle(roundPairs, `${roundKey}-right`);
    return extras.length > 0 ? derangedShuffle([...base, ...extras], `${roundKey}-right-all`) : base;
  }, [roundPairs, extraRightPool, roundKey]);

  // Preload every visible tile on both sides of the active Match round
  useEffect(() => {
    const items = [];
    for (const p of leftCards) {
      if (p?.left) items.push({ text: p.left, lang: 'en' });
    }
    for (const p of rightCards) {
      if (p?.right) items.push({ text: p.right, lang: rightLang === 'ta' ? 'ta' : 'en' });
    }
    if (items.length) preloadAudioPriority(items, { voiceName });
  }, [leftCards, rightCards, rightLang, voiceName]);

  const total = roundPairs.length;
  const doneCount = matchedIds.size;
  const complete = total > 0 && doneCount === total;

  const tryMatch = (leftP, rightP) => {
    if (!leftP || !rightP) return;
    if (leftP.id === rightP.id || leftP.right.toLowerCase() === rightP.right.toLowerCase()) {
      onMatched?.(leftP.id);
      setMatchedIds((prev) => new Set([...prev, leftP.id]));
      setMatchedRightKeys((prev) => new Set([...prev, rightP.right]));
      setSelectedLeftId(null);
      setSelectedRightId(null);
      setWrongPair(null);
      setFeedback('Nice match!');
      window.setTimeout(() => setFeedback((f) => (f === 'Nice match!' ? '' : f)), 900);
      if (matchedIds.size + 1 === total) onRoundComplete?.();
    } else {
      setMistakes((m) => m + 1);
      setWrongPair({ leftId: leftP.id, rightId: rightP.id });
      setFeedback('Try again!');
      window.setTimeout(() => {
        setWrongPair(null);
        setSelectedLeftId(null);
        setSelectedRightId(null);
        setFeedback((f) => (f === 'Try again!' ? '' : f));
      }, 650);
    }
  };

  const chooseLeft = (pair) => {
    if (matchedIds.has(pair.id)) return;
    speakText(pair.left, { speed, voiceName });
    if (selectedRightId) {
      const rightP = roundPairs.find((p) => p.id === selectedRightId);
      setSelectedLeftId(pair.id);
      tryMatch(pair, rightP);
    } else {
      setSelectedLeftId((cur) => (cur === pair.id ? null : pair.id));
    }
  };

  const chooseRight = (pair) => {
    if (matchedRightKeys.has(pair.right)) return;
    speakText(pair.right, { speed, voiceName, lang: rightLang });
    if (selectedLeftId) {
      const leftP = roundPairs.find((p) => p.id === selectedLeftId);
      setSelectedRightId(pair.id);
      tryMatch(leftP, pair);
    } else {
      setSelectedRightId((cur) => (cur === pair.id ? null : pair.id));
    }
  };

  return (
    <Card className="space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
            <Link2 size={16} aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink">Match Quiz</p>
            <p className="text-[11px] font-semibold text-ink-soft">
              Tap a {leftLabel.toLowerCase()} on the left, then its matching {rightLabel.toLowerCase()} on the right.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowHints((h) => !h)}
            className="rounded-full bg-sun-50 px-2.5 py-1 text-[11px] font-bold text-sun-800 ring-1 ring-sun-200"
          >
            {showHints ? 'Hide hints' : 'Hints'}
          </button>
          <Button size="sm" variant="secondary" onClick={onReplay}>
            <RotateCcw size={13} aria-hidden="true" /> Shuffle
          </Button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-soft">
        <span>
          Matched {doneCount} / {total}
          {totalRounds > 1 ? ` · Round ${roundNumber} of ${totalRounds}` : ''}
        </span>
        <div className="flex items-center gap-2">
          {feedback && (
            <span
              className={cn(
                'rounded-full px-2.5 py-0.5 text-[11px] font-extrabold',
                feedback === 'Nice match!' ? 'bg-mint-100 text-mint-800' : 'bg-rose-100 text-rose-700',
              )}
            >
              {feedback}
            </span>
          )}
          <span className="text-rose-600">✕ {mistakes} mistakes</span>
        </div>
      </div>
      <ProgressBar value={total ? (doneCount / total) * 100 : 0} />

      {complete ? (
        <div className="rounded-2xl border border-mint-200 bg-mint-50 p-5 text-center">
          <CheckCircle2 className="mx-auto text-mint-600" size={34} aria-hidden="true" />
          <h3 className="mt-2 text-lg font-extrabold text-ink">Round complete!</h3>
          <p className="mt-1 text-sm font-semibold text-ink-soft">
            All {total} pairs matched with {mistakes} mistake{mistakes === 1 ? '' : 's'}.
          </p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {hasNextRound && (
              <Button variant={onNextSection ? 'secondary' : 'primary'} onClick={onNextRound}>
                Next Round →
              </Button>
            )}
            {onNextSection && (
              <Button variant="primary" onClick={onNextSection}>
                {nextSectionLabel}
              </Button>
            )}
            <Button variant="ghost" onClick={onReplay}>
              <RotateCcw size={14} aria-hidden="true" /> Play Again
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <p className="text-[10px] font-extrabold tracking-wider text-ink-muted uppercase">{leftLabel}</p>
            {leftCards.map((pair) => {
              const matched = matchedIds.has(pair.id);
              const selected = selectedLeftId === pair.id;
              const wrong = wrongPair?.leftId === pair.id;
              return (
                <button
                  key={`l-${pair.id}`}
                  type="button"
                  disabled={matched}
                  onClick={() => chooseLeft(pair)}
                  className={cn(
                    'w-full rounded-xl border-2 px-3 py-2.5 text-left text-sm font-bold transition',
                    matched
                      ? 'border-mint-200 bg-mint-50/70 text-mint-800 line-through decoration-mint-400 opacity-75'
                      : wrong
                        ? 'border-rose-400 bg-rose-50 text-rose-800'
                        : selected
                          ? 'border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-200'
                          : 'border-line bg-white text-ink hover:border-brand-300',
                  )}
                >
                  <span className="flex items-start gap-2">
                    {matched && <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-mint-600" aria-hidden="true" />}
                    {wrong && <XCircle size={15} className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />}
                    <span className="flex-1">{pair.left}</span>
                  </span>
                  {showHints && pair.note && (
                    <span className="mt-1 block text-[10px] font-medium text-ink-soft">{pair.note}</span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="space-y-2">
            <p className="text-[10px] font-extrabold tracking-wider text-ink-muted uppercase">{rightLabel}</p>
            {rightCards.map((pair) => {
              const matched = matchedRightKeys.has(pair.right);
              const selected = selectedRightId === pair.id;
              const wrong = wrongPair?.rightId === pair.id;
              return (
                <button
                  key={`r-${pair.id}`}
                  type="button"
                  disabled={matched}
                  onClick={() => chooseRight(pair)}
                  className={cn(
                    'w-full rounded-xl border-2 px-3 py-2.5 text-left text-sm font-bold transition',
                    matched
                      ? 'border-mint-200 bg-mint-50/70 text-mint-800 line-through decoration-mint-400 opacity-75'
                      : wrong
                        ? 'border-rose-400 bg-rose-50 text-rose-800'
                        : selected
                          ? 'border-brand-500 bg-brand-50 text-brand-800 ring-2 ring-brand-200'
                          : 'border-line bg-white text-ink hover:border-brand-300',
                  )}
                >
                  <span className="flex items-start gap-2">
                    {matched && <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-mint-600" aria-hidden="true" />}
                    {wrong && <XCircle size={15} className="mt-0.5 shrink-0 text-rose-600" aria-hidden="true" />}
                    <span className={cn('flex-1', rightLang === 'ta' && 'font-tamil')}>{pair.right}</span>
                  </span>
                  {showHints && pair.ta && pair.ta !== pair.right && (
                    <span className="font-tamil mt-1 block text-[10px] font-medium text-ink-soft">{pair.ta}</span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </Card>
  );
}

/**
 * Reusable matching game.
 * props:
 *  - pairs: [{ id, left, right, ta?, note? }]
 *  - roundSize?: number of pairs per round (default 5)
 *  - seedPrefix?: string for deterministic shuffling
 *  - speed, voiceName: TTS settings
 *  - onMatched?: (id) => void — called when a pair is matched correctly
 *  - onRoundComplete?: () => void
 *  - leftLabel?, rightLabel?
 *  - rightLang?: 'en' | 'ta' for speaking right-side text
 */
export default function MatchQuiz({
  pairs = [],
  roundSize = 5,
  seedPrefix = 'match',
  speed,
  voiceName,
  onMatched,
  onRoundComplete,
  onNextSection,
  nextSectionLabel,
  leftLabel = 'Question',
  rightLabel = 'Answer',
  rightLang = 'en',
}) {
  const [roundIdx, setRoundIdx] = useState(0);
  const [roundSeed, setRoundSeed] = useState(0);

  const validPairs = useMemo(() => (pairs || []).filter((p) => p && p.id && p.left && p.right), [pairs]);

  const rounds = useMemo(() => {
    if (!validPairs.length) return [];
    const shuffled = seededShuffle(validPairs, `${seedPrefix}-rounds-${roundSeed}`);
    return chunkBalanced(shuffled, Math.max(2, roundSize));
  }, [validPairs, roundSize, seedPrefix, roundSeed]);

  if (validPairs.length < 2) {
    return (
      <Alert tone="error">Need at least 2 items to play Match. This topic does not have enough unique pairs.</Alert>
    );
  }

  const roundPairs = rounds[roundIdx] || [];
  const roundKey = `${seedPrefix}-${roundIdx}-${roundSeed}`;
  const hasNextRound = roundIdx + 1 < rounds.length;

  return (
    <MatchRound
      key={roundKey}
      roundPairs={roundPairs}
      extraRightPool={validPairs.filter((p) => !roundPairs.some((rp) => rp.id === p.id))}
      roundKey={roundKey}
      roundNumber={roundIdx + 1}
      totalRounds={rounds.length}
      hasNextRound={hasNextRound}
      onNextRound={() => setRoundIdx((i) => i + 1)}
      onNextSection={onNextSection}
      nextSectionLabel={nextSectionLabel}
      onReplay={() => setRoundSeed((s) => s + 1)}
      speed={speed}
      voiceName={voiceName}
      onMatched={onMatched}
      onRoundComplete={onRoundComplete}
      leftLabel={leftLabel}
      rightLabel={rightLabel}
      rightLang={rightLang}
    />
  );
}
