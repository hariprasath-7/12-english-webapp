import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Headphones,
  Link2,
  RotateCcw,
  Shuffle,
  Undo2,
  Volume2,
  XCircle,
} from 'lucide-react';

import { PROVERBS } from '../../data/writingGuides';
import { Badge, Button, Card, ProgressBar } from '../../components/ui';
import MatchQuiz from '../../components/MatchQuiz';
import VoiceControls from '../../components/VoiceControls';
import TravelAudioPlayer from '../../components/TravelAudioPlayer';
import { InteractiveTamilText, ReadInTamilToggle, TamilClueButton } from '../../components/TamilReadingHelper';
import { getSavedReadTamilAid, setSavedReadTamilAid } from '../../data/tamilWordGlossary';
import {
  getSavedAutoPlay,
  getSavedVoiceName,
  getSavedVoiceSpeed,
  preloadAudioPriority,
  setSavedVoiceSpeed,
  speakAnswerThenTamil,
  speakTamil,
  speakText,
  stopSpeaking,
} from '../../utils/tts';
import { seededShuffle } from '../../utils/oneMarkQuiz';
import { cn } from '../../utils/cn';

const PROGRESS_KEY = 'padikkalam_proverbs_v1';

function loadProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? JSON.parse(raw) : { mastered: [], hard: [] };
  } catch {
    return { mastered: [], hard: [] };
  }
}

function saveProgress(p) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(p));
  } catch {
    // Ignore storage issues.
  }
}

function cleanWords(sentence) {
  return String(sentence || '')
    .replace(/\.$/, '')
    .split(/\s+/)
    .filter(Boolean);
}

export default function ProverbsPage() {
  const [filterMode, setFilterMode] = useState('all'); // 'all' | 'pyq'
  const [tab, setTab] = useState('study'); // 'study' | 'blank' | 'scramble' | 'match'
  const [speed, setSpeed] = useState(getSavedVoiceSpeed);
  const [voiceName, setVoiceName] = useState(getSavedVoiceName);
  const [autoPlay, setAutoPlay] = useState(getSavedAutoPlay);
  const [readTamilAid, setReadTamilAid] = useState(getSavedReadTamilAid);
  const [travelOpen, setTravelOpen] = useState(false);
  const [progress, setProgress] = useState(loadProgress);

  const list = useMemo(
    () => (filterMode === 'pyq' ? PROVERBS.filter((p) => Boolean(p.pyqYear)) : PROVERBS),
    [filterMode],
  );
  const pyqCount = useMemo(() => PROVERBS.filter((p) => Boolean(p.pyqYear)).length, []);

  // Study queue
  const [studyQueue, setStudyQueue] = useState(() => list);
  const [flipped, setFlipped] = useState(false);

  // Fill-in-the-blank quiz queue (PYQ Q.37 / Q.39 format)
  const [blankQueue, setBlankQueue] = useState(() => list);
  const [blankPicked, setBlankPicked] = useState(null);

  // Un-scramble queue (PYQ Q.38 format)
  const [scramIdx, setScramIdx] = useState(0);
  const [pickedIndices, setPickedIndices] = useState([]);
  const [scramStatus, setScramStatus] = useState(null); // null | 'right' | 'wrong'

  const resetAll = (nextList) => {
    stopSpeaking();
    setStudyQueue(nextList);
    setFlipped(false);
    setBlankQueue(nextList);
    setBlankPicked(null);
    setScramIdx(0);
    setPickedIndices([]);
    setScramStatus(null);
  };

  const handleFilterChange = (nextMode) => {
    setFilterMode(nextMode);
    const nextList = nextMode === 'pyq' ? PROVERBS.filter((p) => Boolean(p.pyqYear)) : PROVERBS;
    resetAll(nextList);
  };

  const handleSpeedChange = (s) => {
    setSpeed(s);
    setSavedVoiceSpeed(s);
  };

  const updateMastery = (id, isGotIt) => {
    setProgress((prev) => {
      const m = new Set(prev.mastered || []);
      const h = new Set(prev.hard || []);
      if (isGotIt) {
        m.add(id);
        h.delete(id);
      } else {
        m.delete(id);
        h.add(id);
      }
      const next = { mastered: [...m], hard: [...h] };
      saveProgress(next);
      return next;
    });
  };

  const currentStudy = studyQueue[0] || null;
  const currentBlank = blankQueue[0] || null;
  const currentScram = list[scramIdx] || null;

  const scramTargetWords = useMemo(
    () => (currentScram ? cleanWords(currentScram.proverb) : []),
    [currentScram],
  );
  const scramTiles = useMemo(
    () =>
      currentScram
        ? seededShuffle(
            scramTargetWords.map((w, i) => ({ id: i, word: w })),
            `${currentScram.id}-scramble`,
          )
        : [],
    [currentScram, scramTargetWords],
  );

  // Smart audio preloading for active + next proverb items
  useEffect(() => {
    const items = [];
    for (const p of [studyQueue[0], studyQueue[1], blankQueue[0], blankQueue[1], currentScram]) {
      if (!p) continue;
      if (p.proverb) items.push({ text: p.proverb, lang: 'en' });
      if (p.meaningEn) items.push({ text: p.meaningEn, lang: 'en' });
      if (p.meaningTa) items.push({ text: p.meaningTa, lang: 'ta' });
    }
    if (items.length) preloadAudioPriority(items, { voiceName });
  }, [studyQueue, blankQueue, currentScram, voiceName]);

  const travelItems = useMemo(
    () =>
      list.map((p) => ({
        id: p.id,
        word: p.proverb,
        meaning: p.meaningEn,
        tamil: p.meaningTa,
        example: '',
      })),
    [list],
  );

  const matchItems = useMemo(
    () =>
      list.map((p) => ({
        id: p.id,
        left: p.proverb,
        right: p.meaningTa,
      })),
    [list],
  );

  const masteredCount = list.filter((p) => (progress.mastered || []).includes(p.id)).length;
  const pct = list.length ? Math.round((masteredCount / list.length) * 100) : 0;

  const handleScramCheck = () => {
    if (!currentScram || pickedIndices.length !== scramTiles.length) return;
    const built = pickedIndices.map((tileIdx) => scramTiles[tileIdx].word).join(' ');
    const target = scramTargetWords.join(' ');
    const ok = built.toLowerCase() === target.toLowerCase();
    setScramStatus(ok ? 'right' : 'wrong');
    updateMastery(currentScram.id, ok);
    if (autoPlay) {
      speakAnswerThenTamil(currentScram.proverb, currentScram.meaningTa, { speed, voiceName });
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 pb-14">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <Badge tone="sun">Part III · Q.37 / Q.38 / Q.39 (3 Marks)</Badge>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Proverbs Hub <span className="text-brand-600">(பழமொழிகள் · {PROVERBS.length})</span>
          </h1>
          <p className="mt-1 text-sm font-medium text-ink-soft">
            Includes all <strong>{pyqCount} official TN 12th PYQ Board Proverbs (2022–2024)</strong> with Fill-in-Blank,
            Un-Scramble (Q.38), Match &amp; Tamil meanings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant={travelOpen ? 'primary' : 'soft'} size="sm" onClick={() => setTravelOpen((o) => !o)}>
            <Headphones size={15} aria-hidden="true" /> {travelOpen ? 'Close Listen' : 'Listen All 3×'}
          </Button>
          <Link to="/writing">
            <Button variant="ghost" size="sm">
              Writing Guides <ArrowRight size={14} aria-hidden="true" />
            </Button>
          </Link>
        </div>
      </div>

      {travelOpen && (
        <TravelAudioPlayer
          title={filterMode === 'pyq' ? 'PYQ Board Proverbs (2022–2024)' : 'All Proverbs'}
          items={travelItems}
          speed={speed}
          voiceName={voiceName}
          defaultRepeat={3}
          onClose={() => setTravelOpen(false)}
        />
      )}

      {/* Progress & Filter Pills */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => handleFilterChange('all')}
              className={cn(
                'rounded-xl border px-3 py-1.5 text-xs font-extrabold transition',
                filterMode === 'all'
                  ? 'border-ink bg-ink text-white'
                  : 'border-line bg-paper text-ink-soft hover:border-brand-300',
              )}
            >
              All ({PROVERBS.length})
            </button>
            <button
              type="button"
              onClick={() => handleFilterChange('pyq')}
              className={cn(
                'rounded-xl border px-3 py-1.5 text-xs font-extrabold transition',
                filterMode === 'pyq'
                  ? 'border-sun-500 bg-sun-400 text-ink'
                  : 'border-line bg-paper text-ink-soft hover:border-sun-300',
              )}
            >
              PYQ Board ({pyqCount})
            </button>
          </div>
          <div className="min-w-[160px] flex-1 sm:max-w-[240px]">
            <div className="flex justify-between text-[11px] font-bold text-ink-soft">
              <span>Mastered</span>
              <span>
                {masteredCount}/{list.length} ({pct}%)
              </span>
            </div>
            <ProgressBar value={pct} className="mt-1" />
          </div>
        </div>
      </Card>

      {/* Mode Tabs + Voice Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap gap-1 rounded-xl border border-line bg-white p-1 shadow-xs">
          {[
            { id: 'study', label: '1. Study Cards', icon: BookOpen },
            { id: 'blank', label: '2. Fill Blank (PYQ)', icon: ClipboardList },
            { id: 'scramble', label: '3. Un-Scramble (Q.38)', icon: Shuffle },
            { id: 'match', label: '4. Match', icon: Link2 },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setTab(t.id);
                }}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-extrabold transition',
                  tab === t.id ? 'bg-ink text-white' : 'text-ink-soft hover:bg-paper hover:text-ink',
                )}
              >
                <Icon size={14} aria-hidden="true" /> {t.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ReadInTamilToggle
            enabled={readTamilAid}
            onToggle={(v) => {
              setReadTamilAid(v);
              setSavedReadTamilAid(v);
            }}
          />
          <VoiceControls
            speed={speed}
            onSpeedChange={handleSpeedChange}
            voiceName={voiceName}
            onVoiceChange={setVoiceName}
            autoPlay={autoPlay}
            onAutoPlayChange={setAutoPlay}
          />
        </div>
      </div>

      {/* TAB 1: STUDY CARDS */}
      {tab === 'study' && (
        <Card className="p-6 sm:p-8">
          {!currentStudy ? (
            <div className="py-6 text-center">
              <CheckCircle2 size={42} className="mx-auto text-mint-600" aria-hidden="true" />
              <h2 className="mt-2 text-lg font-extrabold text-ink">All {list.length} Proverbs Mastered!</h2>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button onClick={() => setTab('blank')}>Start Fill-Blank Quiz →</Button>
                <Button variant="secondary" onClick={() => resetAll(list)}>
                  <RotateCcw size={14} aria-hidden="true" /> Study Again
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-soft">
                <div className="flex items-center gap-2">
                  <span>{studyQueue.length} left</span>
                  {currentStudy.pyqYear && <Badge tone="sun">{currentStudy.pyqYear} Board</Badge>}
                </div>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => speakText(currentStudy.proverb, { speed, voiceName })}
                >
                  <Volume2 size={14} aria-hidden="true" /> Listen
                </Button>
              </div>

              <h2 className="text-xl font-extrabold leading-relaxed text-ink sm:text-2xl">
                <InteractiveTamilText
                  text={currentStudy.proverb}
                  enabled={readTamilAid}
                  hoverMode={true}
                  speed={speed}
                  voiceName={voiceName}
                />
              </h2>

              {!flipped ? (
                <button
                  type="button"
                  onClick={() => {
                    setFlipped(true);
                    if (autoPlay) {
                      speakAnswerThenTamil(currentStudy.meaningEn, currentStudy.meaningTa, { speed, voiceName });
                    }
                  }}
                  className="w-full rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/40 px-5 py-8 text-center text-sm font-extrabold text-brand-700 hover:bg-brand-50"
                >
                  Tap to Show Tamil &amp; English Meaning
                </button>
              ) : (
                <div className="space-y-2.5 rounded-2xl border border-mint-200 bg-mint-50/70 p-5">
                  <p className="text-sm font-bold text-ink">{currentStudy.meaningEn}</p>
                  <div className="flex items-start justify-between gap-2 rounded-xl bg-sun-50 px-3 py-2 text-sm font-bold text-ink">
                    <span>{currentStudy.meaningTa}</span>
                    <button
                      type="button"
                      onClick={() => speakTamil(currentStudy.meaningTa, { speed })}
                      className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold ring-1 ring-sun-200"
                    >
                      <Volume2 size={12} aria-hidden="true" /> தமிழ்
                    </button>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    stopSpeaking();
                    updateMastery(currentStudy.id, false);
                    setStudyQueue((q) => [...q.slice(1), currentStudy]);
                    setFlipped(false);
                  }}
                >
                  Hard
                </Button>
                <Button
                  onClick={() => {
                    stopSpeaking();
                    updateMastery(currentStudy.id, true);
                    setStudyQueue((q) => q.slice(1));
                    setFlipped(false);
                  }}
                >
                  Got It →
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* TAB 2: FILL IN THE BLANK (PYQ Q.37 / Q.39) */}
      {tab === 'blank' && (
        <Card className="p-6 sm:p-8">
          {!currentBlank ? (
            <div className="py-6 text-center">
              <CheckCircle2 size={42} className="mx-auto text-mint-600" aria-hidden="true" />
              <h2 className="mt-2 text-lg font-extrabold text-ink">Fill-in-the-Blank Complete!</h2>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                <Button onClick={() => setTab('scramble')}>Continue to Un-Scramble →</Button>
                <Button variant="secondary" onClick={() => resetAll(list)}>
                  <RotateCcw size={14} aria-hidden="true" /> Practice Again
                </Button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-soft">
                <div className="flex items-center gap-2">
                  <span>{blankQueue.length} left</span>
                  {currentBlank.pyqYear && <Badge tone="sun">{currentBlank.pyqYear} Board</Badge>}
                </div>
                <TamilClueButton key={currentBlank.id} clueTa={currentBlank.meaningTa} speed={speed} />
              </div>

              <h2 className="text-lg font-extrabold text-ink sm:text-xl">{currentBlank.blankPrompt}</h2>

              <div className="grid gap-2.5 sm:grid-cols-2">
                {seededShuffle(currentBlank.options, `${currentBlank.id}-opts`).map((opt) => {
                  const isCorrect = opt === currentBlank.answerWord;
                  const picked = blankPicked === opt;
                  let cls = 'border-line bg-white hover:border-brand-300 hover:bg-brand-50/40';
                  if (blankPicked) {
                    if (isCorrect) cls = 'border-mint-500 bg-mint-50 text-mint-900';
                    else if (picked) cls = 'border-rose-400 bg-rose-50 text-rose-900';
                  }
                  return (
                    <button
                      key={opt}
                      type="button"
                      disabled={Boolean(blankPicked)}
                      onClick={() => {
                        setBlankPicked(opt);
                        updateMastery(currentBlank.id, isCorrect);
                        if (autoPlay) {
                          speakAnswerThenTamil(currentBlank.proverb, currentBlank.meaningTa, { speed, voiceName });
                        }
                      }}
                      className={cn('rounded-2xl border-2 p-3.5 text-left text-sm font-extrabold transition', cls)}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {blankPicked && (
                <div className="space-y-2 rounded-2xl border border-mint-200 bg-mint-50/70 p-4">
                  <div className="flex items-center gap-2 text-sm font-extrabold">
                    {blankPicked === currentBlank.answerWord ? (
                      <>
                        <CheckCircle2 size={18} className="text-mint-600" /> Correct!
                      </>
                    ) : (
                      <>
                        <XCircle size={18} className="text-rose-600" /> Answer: {currentBlank.answerWord}
                      </>
                    )}
                  </div>
                  <p className="text-sm font-bold text-ink">{currentBlank.proverb}</p>
                  <p className="text-xs font-semibold text-ink-soft">{currentBlank.meaningTa}</p>
                  <div className="flex justify-end">
                    <Button
                      size="sm"
                      onClick={() => {
                        stopSpeaking();
                        const ok = blankPicked === currentBlank.answerWord;
                        setBlankQueue((q) => (ok ? q.slice(1) : [...q.slice(1), currentBlank]));
                        setBlankPicked(null);
                      }}
                    >
                      {blankPicked === currentBlank.answerWord ? 'Next →' : 'Retry Later →'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: UN-SCRAMBLE GAME (PYQ Q.38 FORMAT) */}
      {tab === 'scramble' && currentScram && (
        <Card className="p-6 sm:p-8">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-soft">
              <div className="flex items-center gap-2">
                <span>
                  {scramIdx + 1} / {list.length}
                </span>
                {currentScram.pyqYear && <Badge tone="sun">{currentScram.pyqYear} Board</Badge>}
              </div>
              <TamilClueButton key={currentScram.id} clueTa={currentScram.meaningTa} speed={speed} />
            </div>

            <p className="text-sm font-bold text-ink-soft">Tap the words in the right order to build the proverb:</p>

            {/* Built Answer Tray */}
            <div className="flex min-h-[58px] flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/40 p-3">
              {pickedIndices.length === 0 ? (
                <span className="text-xs font-semibold text-ink-muted">Tap words below…</span>
              ) : (
                pickedIndices.map((tileIdx) => (
                  <button
                    key={tileIdx}
                    type="button"
                    disabled={scramStatus !== null}
                    onClick={() => setPickedIndices((prev) => prev.filter((i) => i !== tileIdx))}
                    className="rounded-xl bg-brand-600 px-3 py-1.5 text-sm font-extrabold text-white"
                  >
                    {scramTiles[tileIdx].word}
                  </button>
                ))
              )}
            </div>

            {/* Scrambled Chips */}
            <div className="flex flex-wrap gap-2">
              {scramTiles.map((tile, idx) => {
                const used = pickedIndices.includes(idx);
                return (
                  <button
                    key={tile.id}
                    type="button"
                    disabled={used || scramStatus !== null}
                    onClick={() => {
                      speakText(tile.word, { speed, voiceName });
                      setPickedIndices((prev) => [...prev, idx]);
                    }}
                    className={cn(
                      'rounded-xl border-2 px-3.5 py-2 text-sm font-extrabold transition',
                      used
                        ? 'border-line bg-paper text-ink-muted opacity-40'
                        : 'border-line bg-white text-ink hover:border-brand-400 hover:bg-brand-50',
                    )}
                  >
                    {tile.word}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={pickedIndices.length === 0 || scramStatus !== null}
                onClick={() => setPickedIndices((prev) => prev.slice(0, -1))}
              >
                <Undo2 size={14} aria-hidden="true" /> Undo
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={pickedIndices.length === 0 && scramStatus === null}
                onClick={() => {
                  setPickedIndices([]);
                  setScramStatus(null);
                }}
              >
                Reset
              </Button>
              {scramStatus === null && (
                <Button disabled={pickedIndices.length !== scramTiles.length} onClick={handleScramCheck}>
                  Check Order
                </Button>
              )}
            </div>

            {scramStatus !== null && (
              <div
                className={cn(
                  'space-y-2 rounded-2xl border-2 p-4',
                  scramStatus === 'right' ? 'border-mint-300 bg-mint-50' : 'border-rose-300 bg-rose-50',
                )}
              >
                <p className="text-sm font-extrabold text-ink">
                  {scramStatus === 'right' ? 'Perfect order!' : 'Correct proverb:'} {currentScram.proverb}
                </p>
                <p className="text-xs font-semibold text-ink-soft">{currentScram.meaningTa}</p>
                <div className="flex justify-end">
                  <Button
                    size="sm"
                    onClick={() => {
                      stopSpeaking();
                      setScramIdx((i) => (i + 1) % list.length);
                      setPickedIndices([]);
                      setScramStatus(null);
                    }}
                  >
                    Next Proverb →
                  </Button>
                </div>
              </div>
            )}
          </div>
        </Card>
      )}

      {/* TAB 4: MATCH GAME */}
      {tab === 'match' && (
        <MatchQuiz
          items={matchItems}
          leftLabel="PROVERB"
          rightLabel="தமிழ் பொருள்"
          rightLang="ta"
          speed={speed}
          voiceName={voiceName}
          onNextSection={() => setTab('study')}
          nextSectionLabel="Done! Back to Study Cards →"
        />
      )}
    </div>
  );
}
