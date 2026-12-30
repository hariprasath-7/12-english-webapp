import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  Compass,
  Headphones,
  Lightbulb,
  Link2,
  List,
  MousePointerClick,
  RotateCcw,
  Scale,
  Search,
  Sparkles,
  Tag,
  Type,
  Volume2,
  XCircle,
} from 'lucide-react';

import { useSpotErrorItems } from '../../features/exam/hooks';
import { Badge, Button, Card, EmptyState, PageLoader, ProgressBar } from '../../components/ui';
import VoiceControls from '../../components/VoiceControls';
import TravelAudioPlayer from '../../components/TravelAudioPlayer';
import { TamilClueButton } from '../../components/TamilReadingHelper';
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

const PROGRESS_KEY = 'padikkalam_spot_errors_v1';

const CATEGORY_META = [
  {
    key: 'articles',
    title: 'Articles',
    ta: 'a / an / the',
    icon: Type,
    strip: 'bg-brand-500',
    tone: 'brand',
  },
  {
    key: 'prepositions',
    title: 'Prepositions',
    ta: 'in / on / to / into / for / from / by',
    icon: Compass,
    strip: 'bg-mint-500',
    tone: 'mint',
  },
  {
    key: 'concord',
    title: 'Concord & Verbs',
    ta: 'is / are · was / were · tenses · tags',
    icon: Scale,
    strip: 'bg-sun-400',
    tone: 'sun',
  },
  {
    key: 'degrees',
    title: 'Degrees & Adjectives',
    ta: 'elder to · prefer to · the richest',
    icon: Sparkles,
    strip: 'bg-rose-500',
    tone: 'rose',
  },
  {
    key: 'plurals',
    title: 'Singular & Plural',
    ta: 'advice · furniture · one of the + plural',
    icon: Tag,
    strip: 'bg-brand-500',
    tone: 'brand',
  },
  {
    key: 'conjunctions',
    title: 'Conjunctions & Structure',
    ta: 'though…yet · no sooner…than · both…and',
    icon: Link2,
    strip: 'bg-mint-500',
    tone: 'mint',
  },
  {
    key: 'field',
    title: 'Bonus: Identify the Field',
    ta: 'Sports · Science · Weather · Commerce',
    icon: Lightbulb,
    strip: 'bg-sun-400',
    tone: 'sun',
  },
];

const GOLDEN_RULES = [
  { wrong: 'is / was / has', right: 'are / were / have', tip: 'Check plural vs singular subject' },
  { wrong: 'a M.P. / a hour / a honest', right: 'an M.P. / an hour / an honest', tip: 'Use "an" before vowel sound' },
  { wrong: 'an university / an European', right: 'a university / a European', tip: '"yu" sound takes "a"' },
  {
    wrong: 'told to / discussed about / despite of',
    right: 'told / discussed / despite',
    tip: 'Drop extra preposition',
  },
  {
    wrong: 'prefer … than / elder than / senior than',
    right: 'prefer … to / elder to / senior to',
    tip: 'Always use "to"',
  },
  {
    wrong: 'richest / tallest / largest',
    right: 'the richest / the tallest / the largest',
    tip: 'Always add "the" before superlative',
  },
  { wrong: 'one of the boy is', right: 'one of the boys is', tip: 'one of the + plural noun + singular verb' },
  { wrong: 'Though … but / As … so', right: 'Though … , / As … ,', tip: 'Never use both conjunctions together' },
  {
    wrong: 'No sooner … when / Scarcely … than',
    right: 'No sooner … than / Scarcely … when',
    tip: 'Match the right pair word',
  },
  {
    wrong: 'advices / furnitures / sceneries',
    right: 'advice / furniture / scenery',
    tip: 'Uncountable nouns take no -s',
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

function cleanToken(tok) {
  return tok.replace(/^["'“”‘’(]+|[.,!?;:"'“”‘’)]+$/g, '').toLowerCase();
}

function isTokenPartOfWrong(tok, wrongPhrase) {
  const c = cleanToken(tok);
  if (!c) return false;
  const parts = String(wrongPhrase || '')
    .split(/\s+/)
    .map(cleanToken)
    .filter(Boolean);
  return parts.includes(c);
}

/**
 * Detect missing-word errors (e.g., wrong_word = "lovely", right_word = "a lovely")
 * so we never confuse students about whether to tap the word BEFORE or AFTER the blank (Issue #20).
 */
function isMissingWordItem(item) {
  if (!item) return false;
  const wParts = String(item.wrong_word || '').split(/\s+/).map(cleanToken).filter(Boolean);
  const rParts = String(item.right_word || '').split(/\s+/).map(cleanToken).filter(Boolean);
  if (wParts.length === 0 || rParts.length <= wParts.length) return false;
  return wParts.every((p) => rParts.includes(p));
}

function getMissingWordTokens(item) {
  const wParts = String(item?.wrong_word || '').split(/\s+/).map(cleanToken).filter(Boolean);
  const rParts = String(item?.right_word || '').split(/\s+/).map(cleanToken).filter(Boolean);
  return rParts.filter((p) => !wParts.includes(p)).join(' ');
}

function isTokenAcceptedForTap(tokens, idx, item) {
  const tok = tokens[idx];
  if (isTokenPartOfWrong(tok, item.wrong_word)) return true;
  if (isMissingWordItem(item)) {
    const nextTok = tokens[idx + 1];
    const prevTok = tokens[idx - 1];
    if (nextTok && isTokenPartOfWrong(nextTok, item.wrong_word)) return true;
    if (prevTok && isTokenPartOfWrong(prevTok, item.wrong_word)) return true;
  }
  return false;
}

export default function SpotErrorsPage() {
  const query = useSpotErrorItems();
  const [selectedCat, setSelectedCat] = useState(null);
  const [showCheatSheet, setShowCheatSheet] = useState(false);
  const [tab, setTab] = useState('tap'); // 'tap' | 'quiz' | 'list'
  const [searchTerm, setSearchTerm] = useState('');
  const [progress, setProgress] = useState(loadProgress);
  const [speed, setSpeed] = useState(getSavedVoiceSpeed);
  const [voiceName, setVoiceName] = useState(getSavedVoiceName);
  const [autoPlay, setAutoPlay] = useState(getSavedAutoPlay);
  const [travelOpen, setTravelOpen] = useState(false);

  // Set state
  const [setIdx, setSetIdx] = useState(0);
  const [queue, setQueue] = useState([]);
  const [tapStatus, setTapStatus] = useState(null); // null | 'right' | 'wrong'
  const [tappedIdx, setTappedIdx] = useState(null);
  const [setDone, setSetDone] = useState(false);

  // Quiz state
  const [quizQueue, setQuizQueue] = useState([]);
  const [quizTotal, setQuizTotal] = useState(0);
  const [quizPicked, setQuizPicked] = useState(null);
  const [quizCorrect, setQuizCorrect] = useState(0);
  const [quizWrong, setQuizWrong] = useState(0);
  const [quizDone, setQuizDone] = useState(false);

  const allItems = useMemo(() => query.data || [], [query.data]);
  const masteredSet = useMemo(() => new Set(progress.mastered || []), [progress.mastered]);

  const handleSpeedChange = useCallback((next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  }, []);

  const catItems = useMemo(
    () => (selectedCat ? allItems.filter((it) => it.category === selectedCat) : []),
    [allItems, selectedCat],
  );
  const catSets = useMemo(() => chunkItems(catItems, 5), [catItems]);
  const activeMeta = useMemo(() => CATEGORY_META.find((m) => m.key === selectedCat) || null, [selectedCat]);

  const searchResults = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return [];
    return allItems.filter(
      (it) =>
        it.incorrect_sentence.toLowerCase().includes(q) ||
        it.corrected_sentence.toLowerCase().includes(q) ||
        it.wrong_word.toLowerCase().includes(q) ||
        it.right_word.toLowerCase().includes(q) ||
        (it.explanation_ta || '').toLowerCase().includes(q),
    );
  }, [allItems, searchTerm]);

  const openCategory = (catKey, startTab = 'tap') => {
    stopSpeaking();
    setSelectedCat(catKey);
    setShowCheatSheet(false);
    setTab(catKey === 'field' && startTab === 'tap' ? 'quiz' : startTab);
    setTravelOpen(false);
    setSetIdx(0);
    const items = allItems.filter((it) => it.category === catKey);
    const first = items.slice(0, 5);
    setQueue(first);
    setTapStatus(null);
    setTappedIdx(null);
    setSetDone(false);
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
    const slice = catSets[idx] || [];
    setQueue(slice);
    setTapStatus(null);
    setTappedIdx(null);
    setSetDone(false);
    setQuizQueue(slice);
    setQuizTotal(slice.length);
    setQuizPicked(null);
    setQuizCorrect(0);
    setQuizWrong(0);
    setQuizDone(false);
  };

  const updateMastery = (slug, isRight) => {
    setProgress((prev) => {
      const m = new Set(prev.mastered || []);
      const h = new Set(prev.hard || []);
      if (isRight) {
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

  const currentTap = queue[0] || null;
  const currentQuiz = quizQueue[0] || null;

  // Smart audio preloading: active + next Spot Errors items (EN + TA)
  useEffect(() => {
    const items = [];
    for (const it of [queue[0], queue[1], quizQueue[0], quizQueue[1]]) {
      if (!it) continue;
      if (it.corrected_sentence) items.push({ text: it.corrected_sentence, lang: 'en' });
      if (it.wrong_sentence) items.push({ text: it.wrong_sentence, lang: 'en' });
      if (it.explanation_ta) items.push({ text: it.explanation_ta, lang: 'ta' });
    }
    if (items.length) preloadAudioPriority(items, { voiceName });
  }, [queue, quizQueue, voiceName]);

  const handleTokenTap = (tok, idx) => {
    if (!currentTap || tapStatus !== null) return;
    setTappedIdx(idx);
    const tokens = currentTap.incorrect_sentence.split(/\s+/);
    const ok = isTokenAcceptedForTap(tokens, idx, currentTap);
    setTapStatus(ok ? 'right' : 'wrong');
    updateMastery(currentTap.slug, ok);
    if (autoPlay) {
      speakAnswerThenTamil(currentTap.corrected_sentence, currentTap.explanation_ta, { speed, voiceName });
    }
  };

  const handleTapNext = () => {
    if (!currentTap || tapStatus === null) return;
    stopSpeaking();
    const rest = queue.slice(1);
    if (tapStatus === 'wrong') {
      rest.push(currentTap);
    }
    setQueue(rest);
    setTapStatus(null);
    setTappedIdx(null);
    if (rest.length === 0) setSetDone(true);
  };

  const handleQuizPick = (opt) => {
    if (!currentQuiz || quizPicked !== null) return;
    setQuizPicked(opt);
    const isRight = opt === currentQuiz.right_word;
    if (isRight) {
      setQuizCorrect((c) => c + 1);
      updateMastery(currentQuiz.slug, true);
      if (autoPlay) {
        speakAnswerThenTamil(currentQuiz.corrected_sentence, currentQuiz.explanation_ta, { speed, voiceName });
      }
    } else {
      setQuizWrong((w) => w + 1);
      updateMastery(currentQuiz.slug, false);
    }
  };

  const handleQuizNext = () => {
    if (!currentQuiz || quizPicked === null) return;
    stopSpeaking();
    const isRight = quizPicked === currentQuiz.right_word;
    const rest = quizQueue.slice(1);
    if (!isRight) rest.push(currentQuiz);
    setQuizQueue(rest);
    setQuizPicked(null);
    if (rest.length === 0) setQuizDone(true);
  };

  useEffect(() => () => stopSpeaking(), []);

  const travelItems = useMemo(() => {
    const src = selectedCat ? catItems : allItems.filter((it) => it.category !== 'field');
    return src.map((it) => ({
      word: it.category === 'field' ? it.incorrect_sentence : `${it.wrong_word} → ${it.right_word}`,
      answerLabel: it.corrected_sentence,
      answerList: [it.corrected_sentence],
      answerSpeech: it.corrected_sentence,
      tamil: it.explanation_ta || '',
      example: '',
    }));
  }, [selectedCat, catItems, allItems]);

  if (query.isLoading) return <PageLoader label="Loading Spot the Errors…" />;

  if (query.isError) {
    return (
      <EmptyState
        icon={AlertTriangle}
        title="Could not load Spot the Errors"
        description="Please check your connection and try again."
        action={
          <Button variant="primary" onClick={() => query.refetch()}>
            Retry
          </Button>
        }
      />
    );
  }

  const totalMastered = allItems.filter((it) => masteredSet.has(it.slug)).length;

  // ---------- HUB VIEW ----------
  if (!selectedCat || !activeMeta) {
    return (
      <div className="animate-fade-up space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-[11px] font-extrabold tracking-widest text-brand-700 uppercase">
              Exam Practice · Q.46 (PDF P46–49)
            </p>
            <h1 className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">Spot the Errors</h1>
            <p className="mt-1 text-sm text-ink-soft">
              Tap the wrong word or pick the fix across {allItems.length} clean PDF items + Tamil rules.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant={showCheatSheet ? 'primary' : 'secondary'} onClick={() => setShowCheatSheet((v) => !v)}>
              <Lightbulb size={16} aria-hidden="true" />
              {showCheatSheet ? 'Hide Rules' : 'Golden Rules'}
            </Button>
            <Button variant={travelOpen ? 'primary' : 'soft'} onClick={() => setTravelOpen((o) => !o)}>
              <Headphones size={16} aria-hidden="true" />
              {travelOpen ? 'Close Listen' : 'Listen All'}
            </Button>
          </div>
        </div>

        {travelOpen && travelItems.length > 0 && (
          <TravelAudioPlayer
            title="Spot the Errors"
            items={travelItems}
            speed={speed}
            voiceName={voiceName}
            defaultRepeat={1}
            onClose={() => setTravelOpen(false)}
          />
        )}

        {showCheatSheet && (
          <Card className="p-5 sm:p-6">
            <h2 className="text-base font-extrabold text-ink">Golden Rules Cheat-Sheet (PDF P46)</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[540px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-line text-xs font-extrabold tracking-wider text-ink-muted uppercase">
                    <th className="py-2 pr-3">Wrong</th>
                    <th className="py-2 pr-3">Right</th>
                    <th className="py-2">Tip</th>
                  </tr>
                </thead>
                <tbody>
                  {GOLDEN_RULES.map((r) => (
                    <tr key={r.wrong} className="border-b border-line/60 last:border-0">
                      <td className="py-2 pr-3 font-semibold text-rose-700 line-through decoration-rose-300">
                        {r.wrong}
                      </td>
                      <td className="py-2 pr-3 font-extrabold text-mint-700">{r.right}</td>
                      <td className="py-2 text-xs text-ink-soft">{r.tip}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}

        <Card className="p-4 sm:p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between text-xs font-bold text-ink-soft">
                <span>Sentences mastered</span>
                <span className="text-ink">
                  {totalMastered} / {allItems.length}
                </span>
              </div>
              <ProgressBar value={allItems.length ? (totalMastered / allItems.length) * 100 : 0} className="mt-2" />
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
              placeholder="Search any sentence or rule (e.g. 'advice', 'prefer', 'M.A.', 'fog')…"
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
              <EmptyState icon={Search} title="No matching sentences" description="Try a shorter keyword." />
            ) : (
              searchResults.map((it) => (
                <Card key={it.slug} className="p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="rose">{it.wrong_word}</Badge>
                        <span className="text-xs font-bold text-ink-muted">→</span>
                        <Badge tone="mint">{it.right_word}</Badge>
                      </div>
                      <p className="mt-2 text-sm text-ink-soft">{it.incorrect_sentence}</p>
                      <p className="mt-1 text-sm font-extrabold text-ink">{it.corrected_sentence}</p>
                      {it.explanation_ta && <p className="mt-1 text-xs text-ink-soft">{it.explanation_ta}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakText(it.corrected_sentence, { speed, voiceName })}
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
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CATEGORY_META.map((meta) => {
              const Icon = meta.icon;
              const list = allItems.filter((it) => it.category === meta.key);
              const done = list.filter((it) => masteredSet.has(it.slug)).length;
              const pct = list.length ? (done / list.length) * 100 : 0;
              return (
                <Card key={meta.key} className="overflow-hidden p-0">
                  <div className={cn('h-1.5 w-full', meta.strip)} />
                  <div className="p-5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-paper text-ink">
                        <Icon size={18} aria-hidden="true" />
                      </span>
                      <span className="text-xs font-bold text-ink-muted">{list.length} items</span>
                    </div>
                    <h2 className="mt-3 text-base font-extrabold text-ink">{meta.title}</h2>
                    <p className="text-xs font-medium text-ink-soft">{meta.ta}</p>

                    <div className="mt-4">
                      <ProgressBar value={pct} />
                      <p className="mt-1 text-right text-[11px] font-bold text-ink-soft">
                        {done}/{list.length} mastered
                      </p>
                    </div>

                    <div className="mt-4 grid grid-cols-2 gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => openCategory(meta.key, meta.key === 'field' ? 'quiz' : 'tap')}
                      >
                        <MousePointerClick size={14} aria-hidden="true" />{' '}
                        {meta.key === 'field' ? '1. Quiz' : '1. Tap & Fix'}
                      </Button>
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => openCategory(meta.key, meta.key === 'field' ? 'list' : 'quiz')}
                      >
                        <ClipboardList size={14} aria-hidden="true" /> {meta.key === 'field' ? '2. List' : '2. Quiz'}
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

  // ---------- CATEGORY DETAIL VIEW ----------
  const isField = activeMeta.key === 'field';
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
              setSelectedCat(null);
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" /> Categories
          </Button>
          <div>
            <p className="text-[11px] font-extrabold tracking-wider text-brand-700 uppercase">
              {catItems.length} items
            </p>
            <h1 className="text-xl font-extrabold text-ink sm:text-2xl">{activeMeta.title}</h1>
          </div>
        </div>
        <Button variant={travelOpen ? 'primary' : 'soft'} size="sm" onClick={() => setTravelOpen((o) => !o)}>
          <Headphones size={15} aria-hidden="true" />
          {travelOpen ? 'Close Listen' : 'Listen Category'}
        </Button>
      </div>

      {travelOpen && (
        <TravelAudioPlayer
          title={activeMeta.title}
          items={travelItems}
          speed={speed}
          voiceName={voiceName}
          defaultRepeat={1}
          onClose={() => setTravelOpen(false)}
        />
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-line bg-white p-1 shadow-xs">
          {(isField
            ? [
                { id: 'quiz', label: '1. Quick Quiz', icon: ClipboardList },
                { id: 'list', label: '2. Full List', icon: List },
              ]
            : [
                { id: 'tap', label: '1. Tap Wrong Word', icon: MousePointerClick },
                { id: 'quiz', label: '2. Quick Quiz', icon: ClipboardList },
                { id: 'list', label: '3. Full List', icon: List },
              ]
          ).map((t) => {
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

      {tab !== 'list' && catSets.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {catSets.map((s, idx) => (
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

      {/* TAB 1: TAP WRONG WORD */}
      {tab === 'tap' && !isField && (
        <Card className="p-6 sm:p-8">
          {setDone || !currentTap ? (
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
                {setIdx + 1 < catSets.length && (
                  <Button variant="soft" onClick={() => selectSet(setIdx + 1)}>
                    Next Set →
                  </Button>
                )}
              </div>
            </div>
          ) : (
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-soft">
                <span>
                  Set {setIdx + 1} · {queue.length} left
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {isMissingWordItem(currentTap) && <Badge tone="sun">Missing Word!</Badge>}
                  <span>
                    {isMissingWordItem(currentTap)
                      ? 'Tap the word before OR after the missing word!'
                      : 'Tap the wrong word below!'}
                  </span>
                </div>
              </div>

              {tapStatus === null && currentTap.explanation_ta && (
                <div className="mt-3">
                  <TamilClueButton key={currentTap.slug} clueTa={currentTap.explanation_ta} speed={speed} />
                </div>
              )}

              <div className="mt-5 flex flex-wrap gap-2">
                {currentTap.incorrect_sentence.split(/\s+/).map((tok, idx, tokens) => {
                  const isMissing = isMissingWordItem(currentTap);
                  const isWrongTok = isTokenPartOfWrong(tok, currentTap.wrong_word);
                  const isAccepted = isTokenAcceptedForTap(tokens, idx, currentTap);
                  let cls = 'border-line bg-paper/60 text-ink hover:border-brand-400 hover:bg-brand-50';
                  if (tapStatus !== null) {
                    if (isMissing && isAccepted && (isWrongTok || tappedIdx === idx)) {
                      cls = 'border-mint-500 bg-mint-50 text-mint-900';
                    } else if (!isMissing && isWrongTok) {
                      cls = 'border-rose-500 bg-rose-100 text-rose-800 line-through';
                    } else if (tappedIdx === idx && tapStatus === 'wrong') {
                      cls = 'border-sun-500 bg-sun-100 text-ink';
                    } else {
                      cls = 'border-line bg-white opacity-60';
                    }
                  }
                  return (
                    <button
                      key={idx}
                      type="button"
                      disabled={tapStatus !== null}
                      onClick={() => handleTokenTap(tok, idx)}
                      className={cn(
                        'rounded-xl border-2 px-3.5 py-2 text-base font-extrabold transition sm:text-lg',
                        cls,
                      )}
                    >
                      {tok}
                    </button>
                  );
                })}
              </div>

              {tapStatus !== null && (
                <div
                  className={cn(
                    'mt-6 space-y-2.5 rounded-2xl border-2 p-5',
                    tapStatus === 'right' ? 'border-mint-300 bg-mint-50/70' : 'border-rose-300 bg-rose-50/70',
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-extrabold text-ink">
                        {tapStatus === 'right'
                          ? 'Spot on!'
                          : isMissingWordItem(currentTap)
                            ? 'A word is missing here:'
                            : 'Nice try! Look at the error:'}
                      </span>
                      {isMissingWordItem(currentTap) ? (
                        <>
                          <Badge tone="sun">Missing word</Badge>
                          <span className="text-xs font-bold text-ink-muted">→</span>
                          <Badge tone="mint">+ {getMissingWordTokens(currentTap) || currentTap.right_word}</Badge>
                          <span className="text-xs font-semibold text-ink-soft">
                            (near <strong>{currentTap.wrong_word}</strong>)
                          </span>
                        </>
                      ) : (
                        <>
                          <Badge tone="rose">{currentTap.wrong_word}</Badge>
                          <span className="text-xs font-bold text-ink-muted">→</span>
                          <Badge tone="mint">{currentTap.right_word}</Badge>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakText(currentTap.corrected_sentence, { speed, voiceName })}
                      className="rounded-xl bg-white p-2 text-brand-700 shadow-xs hover:bg-brand-50"
                      aria-label="Listen"
                    >
                      <Volume2 size={16} aria-hidden="true" />
                    </button>
                  </div>
                  <p className="text-base font-extrabold text-ink">{currentTap.corrected_sentence}</p>
                  {currentTap.rule_tip && (
                    <p className="inline-block rounded-lg bg-sun-100 px-2.5 py-1 text-xs font-extrabold text-ink">
                      Rule: {currentTap.rule_tip}
                    </p>
                  )}
                  {currentTap.explanation_ta && (
                    <p className="text-sm font-medium text-ink-soft">
                      <strong className="text-ink">தமிழ்:</strong> {currentTap.explanation_ta}
                    </p>
                  )}
                  <div className="flex justify-end pt-1">
                    <Button variant="primary" size="sm" onClick={handleTapNext}>
                      {tapStatus === 'right' ? 'Next Sentence →' : 'Retry Later →'}
                    </Button>
                  </div>
                </div>
              )}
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
                  <RotateCcw size={15} aria-hidden="true" /> Retry Quiz
                </Button>
                {setIdx + 1 < catSets.length && (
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
                {isField ? 'Which field does this sentence belong to?' : `Replace "${currentQuiz.wrong_word}" with:`}
              </p>
              <h2 className="mt-1.5 text-lg font-extrabold text-ink">{currentQuiz.incorrect_sentence}</h2>

              <div className="mt-5 grid gap-2.5 sm:grid-cols-2">
                {(currentQuiz.options || []).map((opt, idx) => {
                  const isPicked = quizPicked === opt;
                  const isRightOpt = opt === currentQuiz.right_word;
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
                        'flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-extrabold transition',
                        cls,
                      )}
                    >
                      <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-paper text-[11px] font-extrabold text-ink-soft">
                        {String.fromCharCode(65 + idx)}
                      </span>
                      <span className="flex-1">{opt}</span>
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
                  <p className="text-sm font-extrabold text-ink">{currentQuiz.corrected_sentence}</p>
                  {currentQuiz.explanation_ta && (
                    <p className="mt-1 text-xs font-medium text-ink-soft">
                      <strong className="text-ink">தமிழ்:</strong> {currentQuiz.explanation_ta}
                    </p>
                  )}
                  <div className="mt-3 flex justify-end">
                    <Button variant="primary" size="sm" onClick={handleQuizNext}>
                      {quizPicked === currentQuiz.right_word ? 'Next →' : 'Retry Later →'}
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
          {catItems.map((it, i) => (
            <Card key={it.slug} className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-extrabold text-ink-muted">{i + 1}.</span>
                    <Badge tone="rose">{it.wrong_word}</Badge>
                    <span className="text-xs font-bold text-ink-muted">→</span>
                    <Badge tone="mint">{it.right_word}</Badge>
                  </div>
                  <p className="mt-1.5 text-sm text-ink-soft">{it.incorrect_sentence}</p>
                  <p className="mt-1 text-sm font-extrabold text-ink">{it.corrected_sentence}</p>
                  {it.explanation_ta && <p className="mt-1 text-xs text-ink-soft">{it.explanation_ta}</p>}
                </div>
                <button
                  type="button"
                  onClick={() => speakText(it.corrected_sentence, { speed, voiceName })}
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
