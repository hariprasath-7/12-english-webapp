import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  GitBranch,
  Headphones,
  Lightbulb,
  List,
  RotateCcw,
  Search,
  Sparkles,
  ThumbsUp,
  Volume2,
  XCircle,
} from 'lucide-react';

import { useGrammarItems } from '../../features/exam/hooks';
import { Badge, Button, Card, EmptyState, PageLoader, ProgressBar } from '../../components/ui';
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
  speakText,
  stopSpeaking,
} from '../../utils/tts';
import { cn } from '../../utils/cn';

const PROGRESS_KEY = 'padikkalam_grammar_v1';

const TOPIC_META = [
  {
    key: 'conditional',
    qNo: 'Q.28',
    title: 'Conditional Inversion',
    ta: 'Had / Were / Should தொடக்கம்',
    icon: GitBranch,
    strip: 'bg-brand-500',
    tone: 'brand',
  },
  {
    key: 'voice',
    qNo: 'Q.29',
    title: 'Active & Passive Voice',
    ta: '10 விதிகள் + 20 வாக்கியங்கள்',
    icon: ArrowLeftRight,
    strip: 'bg-mint-500',
    tone: 'mint',
  },
  {
    key: 'transform',
    qNo: 'Q.30',
    title: 'Simple, Compound & Complex',
    ta: 'வாக்கிய மாற்றம் & இணைப்பு',
    icon: Sparkles,
    strip: 'bg-sun-400',
    tone: 'sun',
  },
];

const TRANSFORM_CLUES = [
  {
    idea: 'Reason (காரணம்)',
    simple: 'Due to / Owing to / Because of',
    compound: 'so / therefore',
    complex: 'As / Since / Because',
  },
  {
    idea: 'Contrast (முரண்பாடு)',
    simple: 'In spite of / Despite',
    compound: 'but / yet / still',
    complex: 'Though / Although / Even though',
  },
  {
    idea: 'Time (நேரம்)',
    simple: 'V-ing / On + V-ing',
    compound: 'and then / and immediately',
    complex: 'When / As soon as / While / After',
  },
  {
    idea: 'Condition (நிபந்தனை)',
    simple: 'In case of / Without',
    compound: 'must...or / otherwise',
    complex: 'If / Unless',
  },
  {
    idea: 'Purpose (நோக்கம்)',
    simple: 'to + V1 / in order to',
    compound: 'and so',
    complex: 'so that + S + can/could/might',
  },
  {
    idea: 'Addition (கூட்டல்)',
    simple: 'Besides + V-ing',
    compound: 'not only...but also / and also',
    complex: '—',
  },
];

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

function chunkItems(items, size = 5) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

export default function GrammarPage() {
  const query = useGrammarItems();
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [tab, setTab] = useState('cheat'); // 'cheat' | 'study' | 'quiz' | 'list'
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

  const allItems = useMemo(() => query.data || [], [query.data]);
  const voiceRules = useMemo(() => allItems.filter((it) => it.topic === 'voice_rule'), [allItems]);
  const practiceItems = useMemo(() => allItems.filter((it) => it.topic !== 'voice_rule'), [allItems]);

  const masteredSet = useMemo(() => new Set(progress.mastered || []), [progress.mastered]);
  const hardSet = useMemo(() => new Set(progress.hard || []), [progress.hard]);

  const handleSpeedChange = useCallback((next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  }, []);

  const topicItems = useMemo(
    () => (selectedTopic ? practiceItems.filter((it) => it.topic === selectedTopic) : []),
    [practiceItems, selectedTopic],
  );
  const topicSets = useMemo(() => chunkItems(topicItems, 5), [topicItems]);
  const activeMeta = useMemo(() => TOPIC_META.find((m) => m.key === selectedTopic) || null, [selectedTopic]);

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return practiceItems.filter(
      (it) =>
        it.prompt.toLowerCase().includes(q) ||
        it.answer.toLowerCase().includes(q) ||
        (it.explanation_ta || '').toLowerCase().includes(q) ||
        (it.rule_tip || '').toLowerCase().includes(q),
    );
  }, [practiceItems, searchTerm]);

  const openTopic = (topicKey, startTab = 'cheat') => {
    stopSpeaking();
    setSelectedTopic(topicKey);
    setTab(startTab);
    setTravelOpen(false);
    setSetIdx(0);
    const items = practiceItems.filter((it) => it.topic === topicKey);
    const first = items.slice(0, 5);
    setQueue(first);
    setRevealed(false);
    setStudyDone(false);
    setQuizQueue(first);
    setQuizTotal(first.length);
    setQuizPicked(null);
    setQuizCorrect(0);
    setQuizWrong(0);
    setQuizDone(false);
  };

  const selectSet = (idx) => {
    stopSpeaking();
    setSetIdx(idx);
    const slice = topicSets[idx] || [];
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

  // Smart audio preloading: active + next Grammar card/quiz items (EN + TA)
  useEffect(() => {
    const items = [];
    for (const it of [queue[0], queue[1], quizQueue[0], quizQueue[1]]) {
      if (!it) continue;
      if (it.prompt) items.push({ text: it.prompt, lang: 'en' });
      if (it.answer) items.push({ text: it.answer, lang: 'en' });
      if (it.explanation_ta) items.push({ text: it.explanation_ta, lang: 'ta' });
      if (Array.isArray(it.options)) {
        for (const opt of it.options) {
          if (typeof opt === 'string') items.push({ text: opt, lang: 'en' });
        }
      }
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
      speakAnswerThenTamil(currentStudy.answer, currentStudy.explanation_ta, { speed, voiceName });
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
        speakAnswerThenTamil(currentQuiz.answer, currentQuiz.explanation_ta, { speed, voiceName });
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
    if (!isRight) rest.push(currentQuiz);
    setQuizQueue(rest);
    setQuizPicked(null);
    if (rest.length === 0) setQuizDone(true);
  };

  useEffect(() => () => stopSpeaking(), []);

  const travelItems = useMemo(() => {
    const src = selectedTopic ? topicItems : practiceItems;
    return src.map((it) => ({
      word: it.prompt,
      answerLabel: it.answer,
      answerList: [it.answer],
      answerSpeech: it.answer,
      tamil: it.explanation_ta || '',
      example: '',
    }));
  }, [selectedTopic, topicItems, practiceItems]);

  if (query.isLoading) return <PageLoader label="Loading Grammar 2-Marks…" />;

  if (query.isError) {
    return (
      <EmptyState
        icon={Sparkles}
        title="Could not load Grammar"
        description="Please check your connection and try again."
        action={
          <Button variant="primary" onClick={() => query.refetch()}>
            Retry
          </Button>
        }
      />
    );
  }

  const totalMastered = practiceItems.filter((it) => masteredSet.has(it.slug)).length;

  // ---------- HUB VIEW ----------
  if (!selectedTopic || !activeMeta) {
    return (
      <div className="animate-fade-up space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-extrabold tracking-widest text-brand-700 uppercase">
              Exam Practice · Q.28–30 (2 Marks)
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Grammar 2-Marks</h1>
            <p className="mt-1 text-sm text-ink-soft">
              Formula Cheat-Sheets, Study Cards &amp; Quick Quizzes for Conditional, Voice, and Simple/Compound/Complex.
            </p>
          </div>
          <Button
            variant={travelOpen ? 'primary' : 'soft'}
            onClick={() => setTravelOpen((o) => !o)}
            className="shrink-0"
          >
            <Headphones size={16} aria-hidden="true" />
            {travelOpen ? 'Close Listen All' : `Listen All (${practiceItems.length})`}
          </Button>
        </div>

        {travelOpen && travelItems.length > 0 && (
          <TravelAudioPlayer
            title="Grammar 2-Marks"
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
                <span>Sentences mastered</span>
                <span className="text-ink">
                  {totalMastered} / {practiceItems.length}
                </span>
              </div>
              <ProgressBar
                value={practiceItems.length ? (totalMastered / practiceItems.length) * 100 : 0}
                className="mt-2"
              />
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
              placeholder="Search any sentence or rule (e.g. 'Gayathri', 'Unless', 'Had I')…"
              className="w-full rounded-xl border border-line bg-paper/50 py-2.5 pr-4 pl-10 text-sm text-ink placeholder:text-ink-muted focus:border-brand-400 focus:bg-white focus:outline-none"
            />
          </div>
        </Card>

        {searchTerm.trim() ? (
          <div className="space-y-3">
            <p className="text-xs font-bold text-ink-soft">
              {searchResults.length} match{searchResults.length === 1 ? '' : 'es'}
            </p>
            {searchResults.length === 0 ? (
              <EmptyState icon={Search} title="No matching sentences" description="Try a different keyword." />
            ) : (
              searchResults.map((it) => (
                <Card key={it.slug} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <Badge tone="brand">
                        {it.question_no} · {it.group_label}
                      </Badge>
                      <p className="mt-2 text-sm font-bold text-ink-soft">{it.prompt}</p>
                      <p className="mt-1 text-sm font-extrabold text-mint-700">→ {it.answer}</p>
                      {it.explanation_ta && (
                        <p className="mt-1 text-xs font-medium text-ink-soft">{it.explanation_ta}</p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakText(it.answer, { speed, voiceName })}
                      className="shrink-0 rounded-xl bg-brand-50 p-2 text-brand-700 hover:bg-brand-100"
                      aria-label="Listen"
                    >
                      <Volume2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                </Card>
              ))
            )}
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {TOPIC_META.map((meta) => {
              const Icon = meta.icon;
              const list = practiceItems.filter((it) => it.topic === meta.key);
              const done = list.filter((it) => masteredSet.has(it.slug)).length;
              const pct = list.length ? (done / list.length) * 100 : 0;
              return (
                <Card key={meta.key} className="overflow-hidden p-0">
                  <div className={cn('h-1.5 w-full', meta.strip)} />
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <Badge tone={meta.tone}>{meta.qNo}</Badge>
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-paper text-ink">
                        <Icon size={18} aria-hidden="true" />
                      </span>
                    </div>
                    <h2 className="mt-3 text-base font-extrabold text-ink">{meta.title}</h2>
                    <p className="text-xs font-medium text-ink-soft">{meta.ta}</p>
                    <p className="mt-2 text-xs font-bold text-ink-muted">
                      {list.length} sentences{meta.key === 'voice' ? ` + ${voiceRules.length} formulas` : ''}
                    </p>

                    <div className="mt-3">
                      <ProgressBar value={pct} />
                      <p className="mt-1 text-right text-[11px] font-bold text-ink-soft">
                        {done}/{list.length} mastered
                      </p>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <Button variant="primary" size="sm" onClick={() => openTopic(meta.key, 'cheat')}>
                        <Lightbulb size={14} aria-hidden="true" /> Cheat-Sheet
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => openTopic(meta.key, 'quiz')}>
                        <ClipboardList size={14} aria-hidden="true" /> Quiz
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

  // ---------- TOPIC DETAIL VIEW ----------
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
              setSelectedTopic(null);
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" /> Topics
          </Button>
          <div>
            <p className="text-[11px] font-extrabold tracking-wider text-brand-700 uppercase">
              {activeMeta.qNo} · {topicItems.length} sentences
            </p>
            <h1 className="text-xl font-extrabold text-ink sm:text-2xl">{activeMeta.title}</h1>
          </div>
        </div>
        <Button variant={travelOpen ? 'primary' : 'soft'} size="sm" onClick={() => setTravelOpen((o) => !o)}>
          <Headphones size={15} aria-hidden="true" />
          {travelOpen ? 'Close Listen' : 'Listen Topic'}
        </Button>
      </div>

      {travelOpen && (
        <TravelAudioPlayer
          title={`${activeMeta.qNo} · ${activeMeta.title}`}
          items={travelItems}
          speed={speed}
          voiceName={voiceName}
          defaultRepeat={1}
          onClose={() => setTravelOpen(false)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex flex-wrap rounded-xl border border-line bg-white p-1 shadow-xs">
          {[
            { id: 'cheat', label: 'Cheat-Sheet', icon: Lightbulb },
            { id: 'study', label: '1. Study', icon: BookOpen },
            { id: 'quiz', label: '2. Quiz', icon: ClipboardList },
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

      {/* CHEAT-SHEET TAB */}
      {tab === 'cheat' && (
        <Card className="p-5 sm:p-6">
          {selectedTopic === 'conditional' && (
            <div className="space-y-4">
              <h2 className="text-base font-extrabold text-ink">
                Simple Trick: Remove &ldquo;If&rdquo; and move Had / Were / Should to the front
              </h2>
              <div className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-brand-200 bg-brand-50/50 p-4">
                  <Badge tone="brand">Had</Badge>
                  <p className="mt-2 text-xs font-bold text-ink-soft">If I had studied...</p>
                  <p className="mt-1 text-sm font-extrabold text-ink">Had I studied...</p>
                </div>
                <div className="rounded-2xl border border-mint-200 bg-mint-50/50 p-4">
                  <Badge tone="mint">Were</Badge>
                  <p className="mt-2 text-xs font-bold text-ink-soft">If I were a bird...</p>
                  <p className="mt-1 text-sm font-extrabold text-ink">Were I a bird...</p>
                </div>
                <div className="rounded-2xl border border-sun-200 bg-sun-50/70 p-4">
                  <Badge tone="sun">Not</Badge>
                  <p className="mt-2 text-xs font-bold text-ink-soft">If he had not driven...</p>
                  <p className="mt-1 text-sm font-extrabold text-ink">Had he not driven...</p>
                </div>
              </div>
              <div className="flex justify-end">
                <Button variant="primary" size="sm" onClick={() => setTab('study')}>
                  Practice Study Cards →
                </Button>
              </div>
            </div>
          )}

          {selectedTopic === 'voice' && (
            <div className="space-y-4">
              <h2 className="text-base font-extrabold text-ink">10 Active → Passive Verb Rules (PDF Q.29)</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[520px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                      <th className="py-2 pr-3">Tense / Type</th>
                      <th className="py-2 pr-3">Active</th>
                      <th className="py-2 pr-3">Passive</th>
                      <th className="py-2">தமிழ்</th>
                    </tr>
                  </thead>
                  <tbody>
                    {voiceRules.map((r) => (
                      <tr key={r.slug} className="border-b border-line/60 last:border-0">
                        <td className="py-2.5 pr-3 text-xs font-bold text-ink-soft">{r.group_label}</td>
                        <td className="py-2.5 pr-3 font-bold text-ink">{r.prompt}</td>
                        <td className="py-2.5 pr-3 font-extrabold text-mint-700">{r.answer}</td>
                        <td className="py-2.5 text-xs text-ink-soft">{r.explanation_ta}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end">
                <Button variant="primary" size="sm" onClick={() => setTab('study')}>
                  Practice 20 Sentences →
                </Button>
              </div>
            </div>
          )}

          {selectedTopic === 'transform' && (
            <div className="space-y-4">
              <h2 className="text-base font-extrabold text-ink">Simple · Compound · Complex Signal Words</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                      <th className="py-2 pr-3">Idea</th>
                      <th className="py-2 pr-3">Simple</th>
                      <th className="py-2 pr-3">Compound</th>
                      <th className="py-2">Complex</th>
                    </tr>
                  </thead>
                  <tbody>
                    {TRANSFORM_CLUES.map((row) => (
                      <tr key={row.idea} className="border-b border-line/60 last:border-0">
                        <td className="py-2.5 pr-3 text-xs font-extrabold text-ink">{row.idea}</td>
                        <td className="py-2.5 pr-3 font-semibold text-brand-700">{row.simple}</td>
                        <td className="py-2.5 pr-3 font-semibold text-mint-700">{row.compound}</td>
                        <td className="py-2.5 font-semibold text-ink">{row.complex}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end">
                <Button variant="primary" size="sm" onClick={() => setTab('study')}>
                  Practice 19 Sentences →
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      {(tab === 'study' || tab === 'quiz') && topicSets.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {topicSets.map((s, idx) => (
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

      {/* STUDY TAB */}
      {tab === 'study' && (
        <Card className="p-6 sm:p-8">
          {studyDone || !currentStudy ? (
            <div className="py-6 text-center">
              <CheckCircle2 size={44} className="mx-auto text-mint-600" aria-hidden="true" />
              <h2 className="mt-3 text-xl font-extrabold text-ink">Set {setIdx + 1} Complete!</h2>
              <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                <Button variant="primary" onClick={() => setTab('quiz')}>
                  Start Quick Quiz
                </Button>
                <Button variant="secondary" onClick={() => selectSet(setIdx)}>
                  <RotateCcw size={15} aria-hidden="true" /> Repeat Set
                </Button>
                {setIdx + 1 < topicSets.length && (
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
                  {currentStudy.group_label} · {queue.length} left
                </span>
                <div className="flex items-center gap-2">
                  {hardSet.has(currentStudy.slug) && <Badge tone="rose">Hard</Badge>}
                  {masteredSet.has(currentStudy.slug) && <Badge tone="mint">Got It</Badge>}
                </div>
              </div>

              <p className="mt-3 text-xs font-extrabold tracking-wide text-brand-700 uppercase">
                {currentStudy.instruction}
              </p>
              <h2 className="mt-2 text-lg font-extrabold leading-snug text-ink sm:text-xl">
                <InteractiveTamilText
                  text={currentStudy.prompt}
                  enabled={readTamilAid}
                  hoverMode={true}
                  speed={speed}
                  voiceName={voiceName}
                />
              </h2>

              <div className="mt-3 flex flex-wrap items-start gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={() => speakText(currentStudy.prompt, { speed, voiceName })}
                >
                  <Volume2 size={15} aria-hidden="true" /> Listen Sentence
                </Button>
                <ReadInTamilToggle
                  enabled={readTamilAid}
                  onToggle={(v) => {
                    setReadTamilAid(v);
                    setSavedReadTamilAid(v);
                  }}
                />
                {!revealed && currentStudy.explanation_ta && (
                  <TamilClueButton key={currentStudy.slug} clueTa={currentStudy.explanation_ta} speed={speed} />
                )}
              </div>

              {!revealed ? (
                <button
                  type="button"
                  onClick={handleReveal}
                  className="mt-6 w-full rounded-2xl border-2 border-dashed border-brand-300 bg-brand-50/40 px-5 py-8 text-center text-sm font-extrabold text-brand-700 transition hover:bg-brand-50"
                >
                  Tap to Show Answer, Rule &amp; Tamil Tip
                </button>
              ) : (
                <div className="mt-6 space-y-3 rounded-2xl border border-line bg-paper/60 p-5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-base font-extrabold text-mint-700">{currentStudy.answer}</p>
                    <button
                      type="button"
                      onClick={() => speakText(currentStudy.answer, { speed, voiceName })}
                      className="shrink-0 rounded-xl bg-white p-2 text-brand-700 shadow-xs hover:bg-brand-50"
                      aria-label="Listen to answer"
                    >
                      <Volume2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                  {currentStudy.rule_tip && (
                    <p className="inline-block rounded-lg bg-sun-100 px-2.5 py-1 text-xs font-extrabold text-ink">
                      Rule: {currentStudy.rule_tip}
                    </p>
                  )}
                  {currentStudy.explanation_ta && (
                    <p className="text-sm font-medium text-ink-soft">
                      <strong className="text-ink">தமிழ்:</strong> {currentStudy.explanation_ta}
                    </p>
                  )}
                </div>
              )}

              <div className="mt-6 flex items-center justify-between gap-3">
                <span className="text-xs text-ink-muted">Hard items repeat inside this set.</span>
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

      {/* QUIZ TAB */}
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
                  <RotateCcw size={15} aria-hidden="true" /> Retry Quiz
                </Button>
                {setIdx + 1 < topicSets.length && (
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

              <p className="mt-3 text-xs font-extrabold tracking-wide text-brand-700 uppercase">
                {currentQuiz.instruction}
              </p>
              <h2 className="mt-1.5 text-lg font-extrabold text-ink">{currentQuiz.prompt}</h2>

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
                  {currentQuiz.rule_tip && (
                    <p className="text-xs font-extrabold text-ink">Rule: {currentQuiz.rule_tip}</p>
                  )}
                  {currentQuiz.explanation_ta && (
                    <p className="mt-1 text-xs font-medium text-ink-soft">
                      <strong className="text-ink">தமிழ்:</strong> {currentQuiz.explanation_ta}
                    </p>
                  )}
                  <div className="mt-3 flex justify-end">
                    <Button variant="primary" size="sm" onClick={handleQuizNext}>
                      {quizPicked === currentQuiz.answer ? 'Next Sentence →' : 'Retry Later →'}
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}
        </Card>
      )}

      {/* FULL LIST TAB */}
      {tab === 'list' && (
        <div className="space-y-3">
          {topicItems.map((it, i) => (
            <Card key={it.slug} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <p className="text-[11px] font-extrabold text-brand-700 uppercase">
                    {i + 1}. {it.group_label}
                  </p>
                  <p className="mt-1 text-sm font-bold text-ink">{it.prompt}</p>
                  <p className="mt-1 text-sm font-extrabold text-mint-700">→ {it.answer}</p>
                  {it.explanation_ta && <p className="mt-1 text-xs font-medium text-ink-soft">{it.explanation_ta}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => speakText(it.answer, { speed, voiceName })}
                  className="shrink-0 rounded-xl bg-brand-50 p-2 text-brand-700 hover:bg-brand-100"
                  aria-label="Listen"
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
