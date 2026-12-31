import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  BookText,
  CheckCircle2,
  ClipboardList,
  Headphones,
  List,
  RotateCcw,
  Search,
  ThumbsUp,
  Volume2,
  XCircle,
} from 'lucide-react';

import { useProseQaItems } from '../../features/exam/hooks';
import { Badge, Button, Card, EmptyState, PageLoader, ProgressBar } from '../../components/ui';
import VoiceControls from '../../components/VoiceControls';
import TravelAudioPlayer from '../../components/TravelAudioPlayer';
import {
  InteractiveTamilText,
  LessonVisualBanner,
  ReadInTamilToggle,
  TamilClueButton,
} from '../../components/TamilReadingHelper';
import { getProseVisual } from '../../data/lessonVisuals';
import { getSavedReadTamilAid, setSavedReadTamilAid } from '../../data/tamilWordGlossary';
import {
  getSavedAutoPlay,
  getSavedVoiceName,
  getSavedVoiceSpeed,
  preloadAudioPriority,
  setSavedVoiceSpeed,
  speakAnswerThenTamil,
  speakText,
  stopSpeaking,
} from '../../utils/tts';
import { cn } from '../../utils/cn';

const PROGRESS_KEY = 'padikkalam_prose_qa_v1';

const UNIT_STRIPS = {
  1: 'bg-brand-500',
  2: 'bg-mint-500',
  3: 'bg-sun-400',
  4: 'bg-rose-500',
  5: 'bg-brand-500',
  6: 'bg-mint-500',
};

const UNIT_TONES = {
  1: 'brand',
  2: 'mint',
  3: 'sun',
  4: 'rose',
  5: 'brand',
  6: 'mint',
};

function loadProgress() {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? JSON.parse(raw) : { mastered: [], hard: [] };
  } catch {
    return { mastered: [], hard: [] };
  }
}

function saveProgress(progress) {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Ignore storage quota errors
  }
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function HighlightedAnswer({ text, keywords = [] }) {
  const cleanKws = keywords
    .map((k) => (k || '').trim())
    .filter(Boolean)
    .sort((a, b) => b.length - a.length);
  if (!cleanKws.length) return <>{text}</>;
  const regex = new RegExp(`(${cleanKws.map(escapeRegExp).join('|')})`, 'gi');
  const parts = String(text || '').split(regex);
  const kwLower = new Set(cleanKws.map((k) => k.toLowerCase()));
  return (
    <>
      {parts.map((part, idx) =>
        kwLower.has(part.toLowerCase()) ? (
          <mark key={idx} className="rounded-md bg-sun-200/80 px-1 py-0.5 font-extrabold text-ink">
            {part}
          </mark>
        ) : (
          <span key={idx}>{part}</span>
        ),
      )}
    </>
  );
}

function chunkItems(items, size = 5) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

export default function ProseQaPage() {
  const query = useProseQaItems();
  const [selectedUnit, setSelectedUnit] = useState(null);
  const [tab, setTab] = useState('study'); // 'study' | 'quiz' | 'list'
  const [searchTerm, setSearchTerm] = useState('');
  const [progress, setProgress] = useState(loadProgress);
  const [speed, setSpeed] = useState(getSavedVoiceSpeed);
  const [voiceName, setVoiceName] = useState(getSavedVoiceName);
  const [autoPlay, setAutoPlay] = useState(getSavedAutoPlay);
  const [readTamilAid, setReadTamilAid] = useState(getSavedReadTamilAid);
  const [travelOpen, setTravelOpen] = useState(false);

  // Study state
  const [setIdx, setSetIdx] = useState(0);
  const [queue, setQueue] = useState([]);
  const [revealed, setRevealed] = useState(false);
  const [studyDone, setStudyDone] = useState(false);

  // Quiz state
  const [quizQueue, setQuizQueue] = useState([]);
  const [quizTotal, setQuizTotal] = useState(0);
  const [quizPicked, setQuizPicked] = useState(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizWrong, setQuizWrong] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const items = useMemo(() => query.data || [], [query.data]);
  const masteredSet = useMemo(() => new Set(progress.mastered || []), [progress.mastered]);
  const hardSet = useMemo(() => new Set(progress.hard || []), [progress.hard]);

  const handleSpeedChange = useCallback((next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  }, []);

  const units = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      if (!map.has(item.unit_number)) {
        map.set(item.unit_number, {
          unit_number: item.unit_number,
          unit_title: item.unit_title,
          author: item.author,
          items: [],
        });
      }
      map.get(item.unit_number).items.push(item);
    }
    return [...map.values()].sort((a, b) => a.unit_number - b.unit_number);
  }, [items]);

  const activeUnit = useMemo(() => units.find((u) => u.unit_number === selectedUnit) || null, [units, selectedUnit]);

  const unitSets = useMemo(() => (activeUnit ? chunkItems(activeUnit.items, 5) : []), [activeUnit]);

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return items.filter(
      (it) =>
        it.question.toLowerCase().includes(q) ||
        it.answer.toLowerCase().includes(q) ||
        (it.answer_ta || '').toLowerCase().includes(q) ||
        it.unit_title.toLowerCase().includes(q),
    );
  }, [items, searchTerm]);

  const openUnit = (unitNo, startTab = 'study') => {
    stopSpeaking();
    setSelectedUnit(unitNo);
    setTab(startTab);
    setTravelOpen(false);
    setSetIdx(0);
    const unit = units.find((u) => u.unit_number === unitNo);
    const firstSet = unit ? unit.items.slice(0, 5) : [];
    setQueue(firstSet);
    setRevealed(false);
    setStudyDone(false);
    setQuizQueue(firstSet);
    setQuizTotal(firstSet.length);
    setQuizPicked(null);
    setQuizCorrect(0);
    setQuizWrong(0);
    setQuizDone(false);
  };

  const selectSet = (idx) => {
    stopSpeaking();
    setSetIdx(idx);
    const slice = unitSets[idx] || [];
    setQueue(slice);
    setRevealed(false);
    setStudyDone(false);
    setQuizQueue(slice);
    setQuizTotal(slice.length);
    setQuizPicked(null);
    setQuizCorrect(0);
    setQuizWrong(0);
    setQuizDone(false);
  };

  const currentStudy = queue[0] || null;
  const currentQuiz = quizQueue[0] || null;

  // Smart audio preloading: active + next Prose Q&A items (EN + TA)
  useEffect(() => {
    const items = [];
    for (const it of [queue[0], queue[1], quizQueue[0], quizQueue[1]]) {
      if (!it) continue;
      if (it.question) items.push({ text: it.question, lang: 'en' });
      if (it.prompt) items.push({ text: it.prompt, lang: 'en' });
      if (it.answer) items.push({ text: it.answer, lang: 'en' });
      if (it.answer_ta) items.push({ text: it.answer_ta, lang: 'ta' });
    }
    if (items.length) preloadAudioPriority(items, { voiceName });
  }, [queue, quizQueue, voiceName]);

  const updateMastery = (slug, isGotIt) => {
    setProgress((prev) => {
      const m = new Set(prev.mastered || []);
      const h = new Set(prev.hard || []);
      if (isGotIt) {
        m.add(slug);
        h.delete(slug);
      } else {
        m.delete(slug);
        h.add(slug);
      }
      const next = { mastered: [...m], hard: [...h] };
      saveProgress(next);
      return next;
    });
  };

  const handleReveal = () => {
    if (!currentStudy || revealed) return;
    setRevealed(true);
    if (autoPlay) {
      speakAnswerThenTamil(currentStudy.answer, currentStudy.answer_ta, { speed, voiceName });
    }
  };

  const handleStudyMark = (isGotIt) => {
    if (!currentStudy) return;
    stopSpeaking();
    updateMastery(currentStudy.slug, isGotIt);
    const rest = queue.slice(1);
    if (!isGotIt) {
      const insertAt = Math.min(2, rest.length);
      rest.splice(insertAt, 0, currentStudy);
    }
    setQueue(rest);
    setRevealed(false);
    if (rest.length === 0) setStudyDone(true);
  };

  const handleQuizPick = (opt) => {
    if (!currentQuiz || quizPicked !== null) return;
    setQuizPicked(opt);
    const isRight = opt === currentQuiz.answer;
    if (isRight) {
      setQuizCorrect((c) => c + 1);
      updateMastery(currentQuiz.slug, true);
      if (autoPlay) {
        speakAnswerThenTamil(currentQuiz.answer, currentQuiz.answer_ta, { speed, voiceName });
      }
    } else {
      setQuizWrong((w) => w + 1);
      updateMastery(currentQuiz.slug, false);
    }
  };

  const handleQuizNext = () => {
    if (!currentQuiz || quizPicked === null) return;
    stopSpeaking();
    const isRight = quizPicked === currentQuiz.answer;
    const rest = quizQueue.slice(1);
    if (!isRight) {
      rest.push(currentQuiz);
    }
    setQuizQueue(rest);
    setQuizPicked(null);
    if (rest.length === 0) setQuizDone(true);
  };

  useEffect(() => () => stopSpeaking(), []);

  const travelItems = useMemo(() => {
    const src = activeUnit ? activeUnit.items : items;
    return src.map((it) => ({
      word: it.question,
      answerLabel: it.answer,
      answerList: [it.answer],
      answerSpeech: it.answer,
      tamil: it.answer_ta || '',
      example: '',
    }));
  }, [activeUnit, items]);

  if (query.isLoading) return <PageLoader label="Loading Prose 2-Mark Q&A…" />;

  if (query.isError) {
    return (
      <EmptyState
        icon={BookText}
        title="Could not load Prose Q&A"
        description="Please check your connection and try again."
        action={
          <Button variant="primary" onClick={() => query.refetch()}>
            Retry
          </Button>
        }
      />
    );
  }

  const totalMastered = items.filter((it) => masteredSet.has(it.slug)).length;

  // ---------- HUB VIEW ----------
  if (!activeUnit) {
    return (
      <div className="animate-fade-up space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-extrabold tracking-widest text-brand-700 uppercase">
              Exam Practice · Q.34–36 (2 Marks)
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Prose Q&A</h1>
            <p className="mt-1 text-sm text-ink-soft">
              Units 1–6 short answers from the PDF with highlighted keywords, Tamil meaning &amp; audio.
            </p>
          </div>
          <Button
            variant={travelOpen ? 'primary' : 'soft'}
            onClick={() => setTravelOpen((o) => !o)}
            className="shrink-0"
          >
            <Headphones size={16} aria-hidden="true" />
            {travelOpen ? 'Close Listen All' : `Listen All (${items.length})`}
          </Button>
        </div>

        {travelOpen && travelItems.length > 0 && (
          <TravelAudioPlayer
            title="Prose Q&A · All Units"
            items={travelItems}
            speed={speed}
            voiceName={voiceName}
            defaultRepeat={1}
            onClose={() => setTravelOpen(false)}
          />
        )}

        <Card className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-xs font-bold text-ink-soft">
                <span>Mastered across Units 1–6</span>
                <span className="text-ink">
                  {totalMastered} / {items.length}
                </span>
              </div>
              <ProgressBar value={items.length ? (totalMastered / items.length) * 100 : 0} className="mt-2" />
            </div>
            <VoiceControls
              speed={speed}
              onSpeedChange={handleSpeedChange}
              voiceName={voiceName}
              onVoiceChange={setVoiceName}
              autoPlay={autoPlay}
              onAutoPlayChange={setAutoPlay}
              compact
            />
          </div>

          <div className="relative mt-4">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search any prose question, answer, or Tamil meaning…"
              className="w-full rounded-xl border border-line bg-paper/50 py-2.5 pr-4 pl-10 text-sm text-ink placeholder:text-ink-muted focus:border-brand-400 focus:bg-white focus:outline-none"
            />
          </div>
        </Card>

        {searchTerm.trim() ? (
          <div className="space-y-3">
            <p className="text-xs font-bold text-ink-soft">
              {searchResults.length} matching question{searchResults.length === 1 ? '' : 's'}
            </p>
            {searchResults.length === 0 ? (
              <EmptyState
                icon={Search}
                title="No matching questions"
                description="Try searching a shorter word like 'Lucia', 'tea', 'oxygen', or 'chair'."
              />
            ) : (
              searchResults.map((it) => (
                <Card key={it.slug} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <Badge tone={UNIT_TONES[it.unit_number] || 'brand'}>
                        Unit {it.unit_number} · {it.unit_title}
                      </Badge>
                      <h3 className="mt-2 text-sm font-extrabold text-ink">{it.question}</h3>
                      <p className="mt-1.5 text-sm leading-relaxed text-ink">
                        <HighlightedAnswer text={it.answer} keywords={it.keywords} />
                      </p>
                      {it.answer_ta && <p className="mt-1 text-xs font-medium text-ink-soft">{it.answer_ta}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakText(it.answer, { speed, voiceName })}
                      className="shrink-0 rounded-xl bg-brand-50 p-2 text-brand-700 hover:bg-brand-100"
                      aria-label="Listen to answer"
                    >
                      <Volume2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </Card>
              ))
            )}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {units.map((unit) => {
              const unitMastered = unit.items.filter((i) => masteredSet.has(i.slug)).length;
              const pct = unit.items.length ? (unitMastered / unit.items.length) * 100 : 0;
              return (
                <Card key={unit.unit_number} className="overflow-hidden p-0">
                  <div className={cn('h-1.5 w-full', UNIT_STRIPS[unit.unit_number] || 'bg-brand-500')} />
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={UNIT_TONES[unit.unit_number] || 'brand'}>Unit {unit.unit_number}</Badge>
                      <span className="text-xs font-bold text-ink-muted">{unit.items.length} Q&amp;As</span>
                    </div>
                    {getProseVisual(unit.unit_number) && (
                      <img
                        src={getProseVisual(unit.unit_number).image}
                        alt={unit.unit_title}
                        loading="lazy"
                        className="mt-3 h-28 w-full rounded-xl object-cover"
                        onError={(e) => {
                          e.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                    <h2 className="mt-3 text-base font-extrabold text-ink">{unit.unit_title}</h2>
                    {getProseVisual(unit.unit_number)?.titleTa && (
                      <p className="text-xs font-bold text-brand-700">{getProseVisual(unit.unit_number).titleTa}</p>
                    )}
                    {unit.author && <p className="text-xs font-medium text-ink-soft">{unit.author}</p>}

                    <div className="mt-4">
                      <div className="flex justify-between text-[11px] font-bold text-ink-soft">
                        <span>Progress</span>
                        <span>
                          {unitMastered}/{unit.items.length}
                        </span>
                      </div>
                      <ProgressBar value={pct} className="mt-1.5" />
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <Button variant="primary" size="sm" onClick={() => openUnit(unit.unit_number, 'study')}>
                        <BookOpen size={14} aria-hidden="true" /> 1. Study
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => openUnit(unit.unit_number, 'quiz')}>
                        <ClipboardList size={14} aria-hidden="true" /> 2. Quiz
                      </Button>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  // ---------- UNIT DETAIL VIEW ----------
  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              stopSpeaking();
              setTravelOpen(false);
              setSelectedUnit(null);
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" /> Units
          </Button>
          <div>
            <p className="text-[11px] font-extrabold tracking-wider text-brand-700 uppercase">
              Unit {activeUnit.unit_number} · {activeUnit.items.length} Q&amp;As
            </p>
            <h1 className="text-xl font-extrabold text-ink sm:text-2xl">{activeUnit.unit_title}</h1>
          </div>
        </div>
        <Button variant={travelOpen ? 'primary' : 'soft'} size="sm" onClick={() => setTravelOpen((o) => !o)}>
          <Headphones size={15} aria-hidden="true" />
          {travelOpen ? 'Close Listen' : 'Listen Unit'}
        </Button>
      </div>

      {travelOpen && (
        <TravelAudioPlayer
          title={`Unit ${activeUnit.unit_number} · ${activeUnit.unit_title}`}
          items={travelItems}
          speed={speed}
          voiceName={voiceName}
          defaultRepeat={1}
          onClose={() => setTravelOpen(false)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-line bg-white p-1 shadow-xs">
          {[
            { id: 'study', label: '1. Study Cards', icon: BookOpen },
            { id: 'quiz', label: '2. Quick Quiz', icon: ClipboardList },
            { id: 'list', label: '3. Full List', icon: List },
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
            compact
          />
        </div>
      </div>

      {/* Additive story-scene illustration & Tamil summary banner */}
      <LessonVisualBanner visual={getProseVisual(activeUnit.unit_number)} />

      {tab !== 'list' && unitSets.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {unitSets.map((s, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => selectSet(idx)}
              className={cn(
                'rounded-full border px-3 py-1 text-xs font-bold transition',
                setIdx === idx
                  ? 'border-ink bg-ink text-white'
                  : 'border-line bg-white text-ink-soft hover:border-brand-300',
              )}
            >
              Set {idx + 1} ({s.length})
            </button>
          ))}
        </div>
      )}

      {/* TAB 1: STUDY CARDS */}
      {tab === 'study' && (
        <Card className="p-6 sm:p-8">
          {studyDone || !currentStudy ? (
            <div className="py-6 text-center">
              <CheckCircle2 size={44} className="mx-auto text-mint-600" aria-hidden="true" />
              <h2 className="mt-3 text-xl font-extrabold text-ink">Set {setIdx + 1} Complete!</h2>
              <p className="mt-1 text-sm text-ink-soft">Great job! Now try the Quick Quiz or move to the next set.</p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Button variant="primary" onClick={() => setTab('quiz')}>
                  Start Quick Quiz
                </Button>
                <Button variant="secondary" onClick={() => selectSet(setIdx)}>
                  <RotateCcw size={15} aria-hidden="true" /> Repeat Set
                </Button>
                {setIdx + 1 < unitSets.length && (
                  <Button variant="soft" onClick={() => selectSet(setIdx + 1)}>
                    Next Set →
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-ink-soft">
                <span>
                  Set {setIdx + 1} · {queue.length} left
                </span>
                <div className="flex items-center gap-2">
                  {hardSet.has(currentStudy.slug) && <Badge tone="rose">Hard</Badge>}
                  {masteredSet.has(currentStudy.slug) && <Badge tone="mint">Got It</Badge>}
                </div>
              </div>

              <h2 className="mt-4 text-lg font-extrabold leading-snug text-ink sm:text-xl">
                <InteractiveTamilText
                  text={currentStudy.question}
                  enabled={readTamilAid}
                  hoverMode={true}
                  speed={speed}
                  voiceName={voiceName}
                />
              </h2>

              <div className="mt-3 flex flex-wrap gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => speakText(currentStudy.question, { speed, voiceName })}
                >
                  <Volume2 size={15} aria-hidden="true" /> Listen Question
                </Button>
                {!revealed && currentStudy.answer_ta && (
                  <TamilClueButton key={currentStudy.slug} clueTa={currentStudy.answer_ta} speed={speed} />
                )}
              </div>

              {!revealed ? (
                <button
                  type="button"
                  onClick={handleReveal}
                  className="mt-6 w-full rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/40 px-5 py-8 text-center text-sm font-extrabold text-brand-700 transition hover:bg-brand-50"
                >
                  Tap to Show Answer &amp; Tamil Meaning
                </button>
              ) : (
                <div className="mt-6 space-y-4 rounded-2xl border border-line bg-paper/60 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-base font-semibold leading-relaxed text-ink">
                      <HighlightedAnswer text={currentStudy.answer} keywords={currentStudy.keywords} />
                    </p>
                    <button
                      type="button"
                      onClick={() => speakText(currentStudy.answer, { speed, voiceName })}
                      className="shrink-0 rounded-xl bg-white p-2 text-brand-700 shadow-xs hover:bg-brand-50"
                      aria-label="Listen to answer"
                    >
                      <Volume2 size={16} aria-hidden="true" />
                    </button>
                  </div>

                  {currentStudy.keywords?.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[11px] font-extrabold tracking-wider text-ink-muted uppercase">
                        Key words:
                      </span>
                      {currentStudy.keywords.map((kw) => (
                        <span key={kw} className="rounded-lg bg-sun-100 px-2 py-0.5 text-xs font-bold text-ink">
                          {kw}
                        </span>
                      ))}
                    </div>
                  )}

                  {currentStudy.answer_ta && (
                    <div className="flex items-start justify-between gap-3 border-t border-line/70 pt-3">
                      <p className="text-sm font-medium text-ink-soft">
                        <span className="font-extrabold text-ink">தமிழ்:</span> {currentStudy.answer_ta}
                      </p>
                      <button
                        type="button"
                        onClick={() => speakText(currentStudy.answer_ta, { lang: 'ta-IN', speed })}
                        className="shrink-0 rounded-lg p-1.5 text-ink-soft hover:bg-white hover:text-brand-700"
                        aria-label="Listen in Tamil"
                      >
                        <Volume2 size={15} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              <div className="mt-6 flex items-center justify-between gap-3">
                <span className="text-xs text-ink-muted">Hard cards return in this set until you mark Got It.</span>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" onClick={() => handleStudyMark(false)}>
                    <RotateCcw size={14} aria-hidden="true" /> Hard
                  </Button>
                  <Button variant="success" size="sm" onClick={() => handleStudyMark(true)}>
                    <ThumbsUp size={14} aria-hidden="true" /> Got It
                  </Button>
                </div>
              </div>
            </div>
          )}
        </Card>
      )}

      {/* TAB 2: QUICK QUIZ */}
      {tab === 'quiz' && (
        <Card className="p-6 sm:p-8">
          {quizDone || !currentQuiz ? (
            <div className="py-6 text-center">
              <CheckCircle2 size={44} className="mx-auto text-mint-600" aria-hidden="true" />
              <h2 className="mt-3 text-xl font-extrabold text-ink">Quiz Complete!</h2>
              <p className="mt-1 text-sm text-ink-soft">
                Correct: <strong className="text-mint-700">{quizCorrect}</strong> · Wrong retries:{' '}
                <strong className="text-rose-700">{quizWrong}</strong>
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Button variant="primary" onClick={() => selectSet(setIdx)}>
                  <RotateCcw size={15} aria-hidden="true" /> Retry Set Quiz
                </Button>
                {setIdx + 1 < unitSets.length && (
                  <Button variant="soft" onClick={() => selectSet(setIdx + 1)}>
                    Next Set →
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between text-xs font-bold text-ink-soft">
                <span>
                  Set {setIdx + 1} · {quizQueue.length} of {quizTotal} left
                </span>
                <span>
                  <span className="text-mint-700">✓ {quizCorrect}</span> ·{' '}
                  <span className="text-rose-700">✕ {quizWrong}</span>
                </span>
              </div>

              <h2 className="mt-4 text-lg font-extrabold text-ink">{currentQuiz.question}</h2>

              <div className="mt-5 space-y-2.5">
                {(currentQuiz.options || []).map((opt, idx) => {
                  const isPicked = quizPicked === opt;
                  const isRightOpt = opt === currentQuiz.answer;
                  let cls = 'border-line bg-white hover:border-brand-400';
                  if (quizPicked !== null) {
                    if (isRightOpt) cls = 'border-mint-500 bg-mint-50 text-ink';
                    else if (isPicked) cls = 'border-rose-500 bg-rose-50 text-ink';
                    else cls = 'border-line bg-paper/40 opacity-70';
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={quizPicked !== null}
                      onClick={() => handleQuizPick(opt)}
                      className={cn(
                        'flex w-full items-start gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-semibold transition',
                        cls,
                      )}
                    >
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-paper text-[11px] font-extrabold text-ink-soft">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span className="flex-1 leading-snug">{opt}</span>
                      {quizPicked !== null && isRightOpt && (
                        <CheckCircle2 size={18} className="shrink-0 text-mint-600" aria-hidden="true" />
                      )}
                      {quizPicked !== null && isPicked && !isRightOpt && (
                        <XCircle size={18} className="shrink-0 text-rose-600" aria-hidden="true" />
                      )}
                    </button>
                  );
                })}
              </div>

              {quizPicked !== null && (
                <div className="mt-5 rounded-xl bg-paper/70 p-4">
                  {currentQuiz.answer_ta && (
                    <p className="text-xs font-medium text-ink-soft">
                      <strong className="text-ink">தமிழ்:</strong> {currentQuiz.answer_ta}
                    </p>
                  )}
                  <div className="mt-3 flex justify-end">
                    <Button variant="primary" size="sm" onClick={handleQuizNext}>
                      {quizPicked === currentQuiz.answer ? 'Next Question →' : 'Retry Later →'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* TAB 3: FULL LIST */}
      {tab === 'list' && (
        <div className="space-y-3">
          {activeUnit.items.map((it, i) => (
            <Card key={it.slug} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-extrabold text-ink">
                    {i + 1}. {it.question}
                  </p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink">
                    <HighlightedAnswer text={it.answer} keywords={it.keywords} />
                  </p>
                  {it.answer_ta && <p className="mt-1 text-xs font-medium text-ink-soft">{it.answer_ta}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => speakText(it.answer, { speed, voiceName })}
                  className="shrink-0 rounded-xl bg-brand-50 p-2 text-brand-700 hover:bg-brand-100"
                  aria-label="Listen to answer"
                >
                  <Volume2 size={16} aria-hidden="true" />
                </button>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
