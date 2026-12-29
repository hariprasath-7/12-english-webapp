import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Globe2,
  Headphones,
  Layers,
  Lightbulb,
  Link2,
  List,
  MessageSquareQuote,
  Puzzle,
  RotateCcw,
  Scissors,
  Search,
  Sparkles,
  ThumbsUp,
  Type,
  Volume2,
  XCircle,
} from 'lucide-react';

import { useOneMarkItems } from '../../features/exam/hooks';
import { Badge, Button, Card, EmptyState, PageLoader, ProgressBar } from '../../components/ui';
import MatchQuiz from '../../components/MatchQuiz';
import VoiceControls from '../../components/VoiceControls';
import TravelAudioPlayer from '../../components/TravelAudioPlayer';
import {
  getSavedAutoPlay,
  getSavedVoiceName,
  getSavedVoiceSpeed,
  setSavedVoiceSpeed,
  speakAnswerThenTamil,
  speakText,
  stopSpeaking,
} from '../../utils/tts';
import { buildMatchPairs, buildQuestion, getRelatedWords } from '../../utils/oneMarkQuiz';
import { getItemInsight } from '../../data/oneMarkInsights';
import { cn } from '../../utils/cn';

const PROGRESS_KEY = 'padikkalam_onemarks_v1';

const TOPIC_CONFIG = [
  {
    key: 'abbreviation',
    title: 'Abbreviations',
    ta: 'சுருக்கெழுத்து விரிவாக்கம்',
    icon: Type,
    strip: 'bg-brand-500',
    tone: 'brand',
  },
  {
    key: 'compound',
    title: 'Compound Words',
    ta: 'Noun / Verb / Gerund / Prep',
    icon: Puzzle,
    strip: 'bg-mint-500',
    tone: 'mint',
  },
  {
    key: 'foreign',
    title: 'Foreign Words',
    ta: 'பிறமொழிச் சொற்கள்',
    icon: Globe2,
    strip: 'bg-sun-400',
    tone: 'sun',
  },
  {
    key: 'blended',
    title: 'Blended Words',
    ta: 'கலப்புச் சொற்கள்',
    icon: Layers,
    strip: 'bg-rose-500',
    tone: 'rose',
  },
  {
    key: 'british_american',
    title: 'British ↔ American',
    ta: 'பிரிட்டிஷ் ↔ அமெரிக்கன்',
    icon: ArrowLeftRight,
    strip: 'bg-brand-500',
    tone: 'brand',
  },
  {
    key: 'clipped',
    title: 'Clipped Words',
    ta: 'சுருக்கிய சொற்கள்',
    icon: Scissors,
    strip: 'bg-mint-500',
    tone: 'mint',
  },
  {
    key: 'definition',
    title: 'Word Definitions',
    ta: '-ologist / -phobia / -mania',
    icon: BookOpen,
    strip: 'bg-sun-400',
    tone: 'sun',
  },
  {
    key: 'prefix',
    title: 'Prefix',
    ta: 'முன்னொட்டு (un-, dis-, in-)',
    icon: Sparkles,
    strip: 'bg-rose-500',
    tone: 'rose',
  },
  {
    key: 'suffix',
    title: 'Suffix',
    ta: 'பின்னொட்டு (-ly, -ful, -ment)',
    icon: Sparkles,
    strip: 'bg-brand-500',
    tone: 'brand',
  },
  {
    key: 'relative_pronoun',
    title: 'Relative Pronouns',
    ta: 'who / whom / whose / which',
    icon: Link2,
    strip: 'bg-mint-500',
    tone: 'mint',
  },
  {
    key: 'idiom',
    title: 'Idioms & Meanings',
    ta: 'மரபுத்தொடர்கள்',
    icon: MessageSquareQuote,
    strip: 'bg-sun-400',
    tone: 'sun',
  },
  {
    key: 'polite',
    title: 'Polite Alternatives',
    ta: 'மரியாதையான சொற்கள்',
    icon: ThumbsUp,
    strip: 'bg-rose-500',
    tone: 'rose',
  },
  {
    key: 'phrasal_verb',
    title: 'Phrasal Verbs',
    ta: 'வினைச் சொற்றொடர்கள்',
    icon: ClipboardList,
    strip: 'bg-brand-500',
    tone: 'brand',
  },
  {
    key: 'singular_plural',
    title: 'Singular ↔ Plural',
    ta: 'ஒருமை ↔ பன்மை',
    icon: ArrowLeftRight,
    strip: 'bg-mint-500',
    tone: 'mint',
  },
  {
    key: 'syllabification',
    title: 'Syllabification',
    ta: 'அசை பிரித்தல் (1–6)',
    icon: Layers,
    strip: 'bg-sun-400',
    tone: 'sun',
  },
];

function readProgress() {
  if (typeof window === 'undefined') return {};
  try {
    return JSON.parse(window.localStorage.getItem(PROGRESS_KEY) || '{}') || {};
  } catch {
    return {};
  }
}

function saveProgress(next) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage errors.
  }
}

function chunkArray(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

function RelatedWords({ item, allItems, speed, voiceName, compact = false }) {
  const { en, ta } = useMemo(() => getRelatedWords(item, allItems), [item, allItems]);
  if (!en.length && !ta.length) return null;
  return (
    <div className={cn('space-y-1.5 text-left', compact ? 'mt-1.5' : 'mt-3')}>
      {en.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-extrabold text-ink-muted uppercase tracking-wider">Related (EN)</span>
          {en.map((word) => (
            <button
              key={`rel-en-${word}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                speakText(word, { speed, voiceName });
              }}
              className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700 ring-1 ring-brand-100 transition hover:bg-brand-100"
              title={`Listen to ${word}`}
            >
              <Volume2 size={10} aria-hidden="true" />
              {word}
            </button>
          ))}
        </div>
      )}
      {ta.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[10px] font-extrabold text-ink-muted uppercase tracking-wider">தொடர்புடையவை (TA)</span>
          {ta.map((word) => (
            <button
              key={`rel-ta-${word}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                speakText(word, { lang: 'ta-IN', speed });
              }}
              className="font-tamil inline-flex items-center gap-1 rounded-full bg-sun-50 px-2 py-0.5 text-[11px] font-bold text-sun-800 ring-1 ring-sun-200 transition hover:bg-sun-100"
              title={`தமிழில் கேளுங்கள்: ${word}`}
            >
              <Volume2 size={10} aria-hidden="true" />
              {word}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function ItemInsightBox({ item, speed, voiceName, compact = false }) {
  const info = useMemo(() => getItemInsight(item), [item]);
  if (!info) return null;
  return (
    <div
      className={cn(
        'rounded-xl border border-brand-100 bg-brand-50/40 text-left',
        compact ? 'mt-2 px-3 py-2' : 'mt-3 px-4 py-3',
      )}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Badge tone="brand">{info.fieldEn}</Badge>
          <span className="font-tamil text-[11px] font-bold text-ink-soft">{info.fieldTa}</span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => speakText(`${info.fieldEn}. ${info.whyEn}`, { speed, voiceName })}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-extrabold text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
            aria-label="Listen explanation in English"
          >
            <Volume2 size={11} aria-hidden="true" /> EN
          </button>
          <button
            type="button"
            onClick={() => speakText(info.whyTa, { lang: 'ta-IN', speed })}
            className="inline-flex items-center gap-1 rounded-lg bg-white px-2 py-1 text-[10px] font-extrabold text-sun-800 ring-1 ring-sun-200 hover:bg-sun-50"
            aria-label="Listen explanation in Tamil"
          >
            <Volume2 size={11} aria-hidden="true" /> தமிழ்
          </button>
        </div>
      </div>
      <p className="mt-1.5 text-xs font-semibold text-ink">{info.whyEn}</p>
      <p className="font-tamil mt-0.5 text-xs font-medium text-ink-soft">{info.whyTa}</p>
    </div>
  );
}

const DOUBTS_KEY = 'padikkalam_onemark_doubts_v1';

function readDoubts() {
  if (typeof window === 'undefined') return [];
  try {
    return JSON.parse(window.localStorage.getItem(DOUBTS_KEY) || '[]') || [];
  } catch {
    return [];
  }
}

function saveDoubts(list) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DOUBTS_KEY, JSON.stringify(list));
  } catch {
    // Ignore storage errors.
  }
}

export default function OneMarksPage() {
  const query = useOneMarkItems();
  const [speed, setSpeed] = useState(() => getSavedVoiceSpeed());
  const [voiceName, setVoiceName] = useState(() => getSavedVoiceName());
  const [search, setSearch] = useState('');
  const [selectedTopic, setSelectedTopic] = useState(null);
  const [activeTab, setActiveTab] = useState('study'); // 'study' | 'quiz' | 'list'
  const [groupFilter, setGroupFilter] = useState('all');
  const [travelPlaylist, setTravelPlaylist] = useState(null);
  const [progress, setProgress] = useState(() => readProgress());

  useEffect(() => () => stopSpeaking(), []);

  const allItems = useMemo(() => (Array.isArray(query.data) ? query.data : []), [query.data]);

  const byTopic = useMemo(() => {
    const map = {};
    for (const cfg of TOPIC_CONFIG) map[cfg.key] = [];
    for (const item of allItems) {
      if (!map[item.topic]) map[item.topic] = [];
      map[item.topic].push(item);
    }
    return map;
  }, [allItems]);

  const markLearned = useCallback((slug) => {
    setProgress((prev) => {
      if (prev[slug]) return prev;
      const next = { ...prev, [slug]: true };
      saveProgress(next);
      return next;
    });
  }, []);

  const searchHits = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return [];
    return allItems
      .filter(
        (it) =>
          it.prompt.toLowerCase().includes(q) ||
          it.answer.toLowerCase().includes(q) ||
          (it.meaning_ta || '').toLowerCase().includes(q) ||
          (it.group_label || '').toLowerCase().includes(q),
      )
      .slice(0, 30);
  }, [allItems, search]);

  const openTravel = useCallback((topicKey, list, title) => {
    if (!list.length) return;
    setTravelPlaylist({
      title,
      items: list.map((it) => {
        const insight = getItemInsight(it);
        return {
          key: it.slug,
          word: it.prompt.replace(/___/g, 'blank'),
          answerLabel: it.answer,
          answerSpeech: it.answer,
          answerList: [it.answer],
          meaningTa: insight?.whyTa || it.meaning_ta || '',
          exampleEn: insight?.whyEn || (topicKey === 'compound' || topicKey === 'syllabification' ? it.hint || '' : ''),
        };
      }),
    });
  }, []);

  const handleSpeedChange = (next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  };

  if (query.isLoading) return <PageLoader label="Loading all 15 One-Mark PDF topics…" />;

  const activeCfg = selectedTopic ? TOPIC_CONFIG.find((c) => c.key === selectedTopic) : null;
  const activeItems = selectedTopic ? byTopic[selectedTopic] || [] : [];
  const groups = [...new Set(activeItems.map((i) => i.group_label).filter(Boolean))];
  const showGroupFilters = groups.length > 1 && ['compound', 'syllabification', 'definition'].includes(selectedTopic);
  const filteredItems =
    groupFilter === 'all' || !showGroupFilters ? activeItems : activeItems.filter((i) => i.group_label === groupFilter);

  const totalItems = allItems.length;
  const totalLearned = allItems.filter((i) => progress[i.slug]).length;

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          {activeCfg && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                stopSpeaking();
                setTravelPlaylist(null);
                setSelectedTopic(null);
                setGroupFilter('all');
                setActiveTab('study');
              }}
              className="mt-0.5 shrink-0"
            >
              <ArrowLeft size={16} aria-hidden="true" /> Topics
            </Button>
          )}
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              {activeCfg ? activeCfg.title : 'One-Marks Hub (15 PDF Topics)'}
            </h1>
            <p className="font-tamil mt-0.5 text-xs text-ink-soft">
              {activeCfg
                ? `${activeCfg.ta} · ${activeItems.length} கேள்விகள்`
                : 'PDF பக்கங்கள் 4–14 · Abbreviations முதல் Syllabification வரை அனைத்து 15 தலைப்புகளும்!'}
            </p>
          </div>
        </div>
        <VoiceControls
          speed={speed}
          onSpeedChange={handleSpeedChange}
          voiceName={voiceName}
          onVoiceChange={setVoiceName}
        />
      </div>

      {travelPlaylist && (
        <TravelAudioPlayer
          title={travelPlaylist.title}
          items={travelPlaylist.items}
          speed={speed}
          voiceName={voiceName}
          onClose={() => setTravelPlaylist(null)}
        />
      )}

      {totalItems === 0 ? (
        <EmptyState icon={BookOpen} title="No One-Mark items published yet" description="Please check back soon." />
      ) : !activeCfg ? (
        <div className="space-y-4">
          {/* Summary + Live Search Bar */}
          <Card className="space-y-3 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="brand">Issue #11 · PDF Pages 4–14</Badge>
                  <span className="text-xs font-semibold text-ink-soft">15 Topics · {totalItems} items</span>
                </div>
                <p className="mt-1 text-lg font-extrabold text-ink">
                  {totalLearned} / {totalItems} learned
                </p>
              </div>
              <div className="relative w-full sm:w-72">
                <Search
                  size={15}
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-ink-muted"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search any word, idiom, plural…"
                  className="w-full rounded-xl border border-line bg-paper py-2 pr-3 pl-9 text-sm font-medium text-ink placeholder:text-ink-muted focus:border-brand-400 focus:bg-white focus:outline-none"
                />
              </div>
            </div>
            <ProgressBar value={totalItems ? (totalLearned / totalItems) * 100 : 0} />
          </Card>

          {search.trim() ? (
            <Card className="space-y-2 p-4">
              <p className="text-xs font-extrabold text-ink-soft">
                Search results ({searchHits.length}
                {searchHits.length === 30 ? '+' : ''})
              </p>
              {searchHits.length === 0 ? (
                <p className="py-4 text-center text-sm text-ink-muted">No matching items found.</p>
              ) : (
                <div className="divide-y divide-line">
                  {searchHits.map((it) => (
                    <div key={it.slug} className="flex items-start justify-between gap-3 py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="text-sm font-extrabold text-ink">{it.prompt}</span>
                          <span className="text-ink-muted">→</span>
                          <span className="text-sm font-bold text-mint-700">{it.answer}</span>
                        </div>
                        {it.meaning_ta && <p className="font-tamil text-xs text-ink-soft">{it.meaning_ta}</p>}
                        {it.hint && <p className="text-xs text-ink-muted">{it.hint}</p>}
                        <RelatedWords item={it} allItems={allItems} speed={speed} voiceName={voiceName} compact />
                        <ItemInsightBox item={it} speed={speed} voiceName={voiceName} compact />
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          speakText(`${it.prompt.replace(/___/g, 'blank')}. ${it.answer}`, { speed, voiceName })
                        }
                        className="shrink-0 rounded-lg border border-line bg-paper p-1.5 text-ink-soft hover:text-brand-700"
                        aria-label={`Listen ${it.prompt}`}
                      >
                        <Volume2 size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </Card>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
              {TOPIC_CONFIG.map((cfg) => {
                const Icon = cfg.icon;
                const list = byTopic[cfg.key] || [];
                const done = list.filter((i) => progress[i.slug]).length;
                const pct = list.length ? Math.round((done / list.length) * 100) : 0;
                return (
                  <Card key={cfg.key} className="overflow-hidden p-0">
                    <div className={cn('h-1.5 w-full', cfg.strip)} />
                    <div className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="inline-flex h-8 w-8 items-center justify-center rounded-xl bg-paper text-ink">
                            <Icon size={17} aria-hidden="true" />
                          </span>
                          <h2 className="mt-2 text-base font-extrabold text-ink">{cfg.title}</h2>
                          <p className="font-tamil truncate text-xs font-medium text-ink-soft">{cfg.ta}</p>
                        </div>
                        <Badge tone={cfg.tone}>{list.length}</Badge>
                      </div>
                      <ProgressBar value={pct} />
                      <div className="grid grid-cols-3 gap-1.5">
                        <Button
                          size="sm"
                          onClick={() => {
                            setSelectedTopic(cfg.key);
                            setActiveTab('study');
                            setGroupFilter('all');
                          }}
                          className="px-1.5 text-xs"
                        >
                          <BookOpen size={13} aria-hidden="true" /> Study
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setSelectedTopic(cfg.key);
                            setActiveTab('quiz');
                            setGroupFilter('all');
                          }}
                          className="px-1.5 text-xs"
                        >
                          <ClipboardList size={13} aria-hidden="true" /> Quiz
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setSelectedTopic(cfg.key);
                            setActiveTab('match');
                            setGroupFilter('all');
                          }}
                          className="px-1.5 text-xs"
                        >
                          <Link2 size={13} aria-hidden="true" /> Match
                        </Button>
                      </div>
                      <button
                        type="button"
                        onClick={() => openTravel(cfg.key, list, cfg.title)}
                        className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-sun-200 bg-sun-50 py-1.5 text-xs font-extrabold text-sun-800 transition hover:bg-sun-100"
                      >
                        <Headphones size={13} aria-hidden="true" /> Listen All 3× ({list.length})
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* 4 Simple Tabs + Listen All 3x — no wrapping overlap */}
          <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-line bg-white p-1.5 shadow-sm">
              {[
                { key: 'study', label: '1. Study Cards', icon: BookOpen },
                { key: 'quiz', label: '2. Quick Quiz', icon: ClipboardList },
                { key: 'list', label: `3. Full List (${filteredItems.length})`, icon: List },
                { key: 'match', label: '4. Match', icon: Link2 },
              ].map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.key;
                return (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => {
                      stopSpeaking();
                      setActiveTab(t.key);
                    }}
                    className={cn(
                      'inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-2 text-xs font-extrabold transition sm:text-sm',
                      active ? 'bg-ink text-white shadow-sm' : 'text-ink-soft hover:bg-paper hover:text-ink',
                    )}
                  >
                    <Icon size={14} className={active ? 'text-sun-400' : undefined} aria-hidden="true" />
                    {t.label}
                  </button>
                );
              })}
            </div>
            <Button
              size="sm"
              variant="secondary"
              className="shrink-0 self-start whitespace-nowrap sm:self-auto"
              onClick={() => openTravel(activeCfg.key, filteredItems, activeCfg.title)}
            >
              <Headphones size={15} aria-hidden="true" /> Listen All 3×
            </Button>
          </div>

          {/* Sub-group filter chips (Compound patterns, Syllable counts, Definition types) */}
          {showGroupFilters && (
            <div className="flex flex-wrap items-center gap-2 py-0.5">
              <button
                type="button"
                onClick={() => setGroupFilter('all')}
                className={cn(
                  'shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold leading-none transition',
                  groupFilter === 'all' ? 'bg-brand-600 text-white' : 'bg-white text-ink-soft ring-1 ring-line',
                )}
              >
                All ({activeItems.length})
              </button>
              {groups.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGroupFilter(g)}
                  className={cn(
                    'shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 text-xs font-bold leading-none transition',
                    groupFilter === g ? 'bg-brand-600 text-white' : 'bg-white text-ink-soft ring-1 ring-line',
                  )}
                >
                  {g}
                </button>
              ))}
            </div>
          )}

          {activeTab === 'study' && (
            <OneMarkStudy
              key={`${selectedTopic}-${groupFilter}`}
              items={filteredItems}
              allItems={allItems}
              speed={speed}
              voiceName={voiceName}
              onGotIt={markLearned}
              onGoQuiz={() => setActiveTab('quiz')}
            />
          )}

          {activeTab === 'quiz' && (
            <OneMarkQuiz
              key={`${selectedTopic}-${groupFilter}-quiz`}
              items={filteredItems}
              allItems={allItems}
              topicKey={selectedTopic}
              speed={speed}
              voiceName={voiceName}
              onMastered={markLearned}
            />
          )}

          {activeTab === 'match' && (
            <OneMarkMatch
              key={`${selectedTopic}-${groupFilter}-match`}
              items={filteredItems}
              speed={speed}
              voiceName={voiceName}
              onMatched={markLearned}
              seedPrefix={`${selectedTopic}-${groupFilter}`}
            />
          )}

          {activeTab === 'list' && (
            <Card className="divide-y divide-line p-2 sm:p-4">
              {filteredItems.map((it, idx) => (
                <div key={it.slug} className="flex items-start justify-between gap-3 px-2 py-2.5">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-ink-muted">{idx + 1}.</span>
                      <span className="text-sm font-extrabold text-ink">{it.prompt}</span>
                      <span className="text-ink-muted">→</span>
                      <span className="text-sm font-bold text-mint-700">{it.answer}</span>
                      {progress[it.slug] && <Badge tone="mint">✓</Badge>}
                    </div>
                    {it.meaning_ta && <p className="font-tamil mt-0.5 pl-5 text-xs text-ink-soft">{it.meaning_ta}</p>}
                    {it.hint && <p className="mt-0.5 pl-5 text-xs text-ink-muted">{it.hint}</p>}
                    <div className="pl-5">
                      <RelatedWords item={it} allItems={allItems} speed={speed} voiceName={voiceName} compact />
                      <ItemInsightBox item={it} speed={speed} voiceName={voiceName} compact />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakText(`${it.prompt.replace(/___/g, 'blank')}. ${it.answer}`, { speed, voiceName })
                    }
                    className="shrink-0 rounded-lg border border-line bg-paper p-1.5 text-ink-soft hover:text-brand-700"
                    aria-label={`Listen ${it.prompt}`}
                  >
                    <Volume2 size={14} />
                  </button>
                </div>
              ))}
            </Card>
          )}
        </div>
      )}
    </div>
  );
}

function OneMarkStudy({ items, allItems, speed, voiceName, onGotIt, onGoQuiz }) {
  const sets = useMemo(() => chunkArray(items, 5), [items]);
  const [setIdx, setSetIdx] = useState(0);
  const currentSet = sets[setIdx] || [];
  const [queue, setQueue] = useState(() => currentSet);
  const [flipped, setFlipped] = useState(false);
  const [doneCount, setDoneCount] = useState(0);

  const switchSet = (idx) => {
    stopSpeaking();
    setSetIdx(idx);
    setQueue(sets[idx] || []);
    setFlipped(false);
    setDoneCount(0);
  };

  const current = queue[0];

  if (!current) {
    return (
      <Card className="p-6 text-center">
        <CheckCircle2 className="mx-auto text-mint-600" size={38} aria-hidden="true" />
        <h3 className="mt-2 text-lg font-extrabold text-ink">Set {setIdx + 1} learned!</h3>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {setIdx + 1 < sets.length && <Button onClick={() => switchSet(setIdx + 1)}>Next: Set {setIdx + 2} →</Button>}
          <Button variant={setIdx + 1 < sets.length ? 'secondary' : 'primary'} onClick={onGoQuiz}>
            Start Quick Quiz →
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {sets.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 py-0.5">
          {sets.map((s, idx) => (
            <button
              key={`om-set-${idx}`}
              type="button"
              onClick={() => switchSet(idx)}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-extrabold leading-none transition',
                idx === setIdx ? 'bg-brand-600 text-white' : 'border border-line bg-white text-ink-soft',
              )}
            >
              Set {idx + 1}
            </button>
          ))}
        </div>
      )}

      <Card
        className={cn(
          'min-h-[250px] cursor-pointer space-y-4 p-5 transition sm:p-7',
          flipped ? 'border-brand-300 bg-brand-50/20' : 'border-line bg-white hover:border-brand-200',
        )}
        onClick={() => {
          const next = !flipped;
          setFlipped(next);
          if (next && getSavedAutoPlay()) {
            speakAnswerThenTamil(current.answer, current.meaning_ta, { speed, voiceName });
          }
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const next = !flipped;
            setFlipped(next);
            if (next && getSavedAutoPlay()) {
              speakAnswerThenTamil(current.answer, current.meaning_ta, { speed, voiceName });
            }
          }
        }}
      >
        <div className="flex items-center justify-between text-xs font-bold text-ink-muted">
          <span>{current.group_label || 'One-Mark'}</span>
          <span>
            {doneCount} / {currentSet.length} Got It
          </span>
        </div>
        <ProgressBar value={currentSet.length ? (doneCount / currentSet.length) * 100 : 0} />

        <div className="text-center">
          <h2 className="text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{current.prompt}</h2>
          <div className="mt-3 flex justify-center">
            <Button
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                speakText(current.prompt.replace(/___/g, 'blank'), { speed, voiceName });
              }}
            >
              <Volume2 size={15} aria-hidden="true" /> Listen
            </Button>
          </div>
          <div onClick={(e) => e.stopPropagation()}>
            <RelatedWords item={current} allItems={allItems || items} speed={speed} voiceName={voiceName} />
          </div>
        </div>

        {!flipped ? (
          <div className="rounded-2xl border border-dashed border-brand-200 bg-paper px-4 py-5 text-center">
            <p className="text-sm font-bold text-brand-700">Tap card to see answer</p>
            <p className="font-tamil mt-0.5 text-xs text-ink-soft">பதில் பார்க்க அழுத்தவும்</p>
          </div>
        ) : (
          <div className="space-y-2 rounded-2xl border border-mint-200 bg-mint-50 p-4 text-center">
            <div className="flex items-center justify-center gap-2">
              <p className="text-lg font-extrabold text-mint-900 sm:text-xl">{current.answer}</p>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  speakText(current.answer, { speed, voiceName });
                }}
                className="shrink-0 rounded-lg bg-white p-1.5 text-mint-800 ring-1 ring-mint-200 hover:bg-mint-100"
                aria-label="Listen to answer"
              >
                <Volume2 size={14} aria-hidden="true" />
              </button>
            </div>
            {current.meaning_ta && (
              <div className="flex items-center justify-center gap-1.5">
                <p className="font-tamil text-sm font-bold text-ink">{current.meaning_ta}</p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakText(current.meaning_ta, { lang: 'ta-IN', speed });
                  }}
                  className="shrink-0 rounded-lg bg-white p-1 text-sun-800 ring-1 ring-sun-200 hover:bg-sun-50"
                  aria-label="Listen Tamil meaning"
                >
                  <Volume2 size={12} aria-hidden="true" />
                </button>
              </div>
            )}
            {current.hint && <p className="text-xs font-semibold text-ink-soft">{current.hint}</p>}
            <ItemInsightBox item={current} speed={speed} voiceName={voiceName} />
          </div>
        )}

        <div className="flex justify-end gap-2 pt-1">
          <Button
            variant="secondary"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              stopSpeaking();
              setQueue((q) => [...q.slice(1), current]);
              setFlipped(false);
            }}
          >
            <RotateCcw size={14} aria-hidden="true" /> Hard
          </Button>
          <Button
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              stopSpeaking();
              onGotIt(current.slug);
              setDoneCount((d) => d + 1);
              setQueue((q) => q.slice(1));
              setFlipped(false);
            }}
          >
            <ThumbsUp size={14} aria-hidden="true" /> Got It
          </Button>
        </div>
      </Card>
    </div>
  );
}

function OneMarkQuiz({ items, allItems, topicKey, speed, voiceName, onMastered }) {
  const sets = useMemo(() => chunkArray(items, 5), [items]);
  const [setIdx, setSetIdx] = useState(0);
  const currentSet = sets[setIdx] || [];
  const [queue, setQueue] = useState(() => currentSet);
  const [mastered, setMastered] = useState(0);
  const [picked, setPicked] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const [compoundMode, setCompoundMode] = useState('mixed'); // 'mixed' | 'pattern_to_word' | 'word_to_pattern'
  const [showDoubts, setShowDoubts] = useState(false);
  const [doubtText, setDoubtText] = useState('');
  const [doubts, setDoubts] = useState(() => readDoubts());

  const current = queue[0];
  const question = useMemo(
    () => (current ? buildQuestion(current, allItems || items, String(queue.length), compoundMode) : null),
    [current, allItems, items, queue.length, compoundMode],
  );

  const switchSet = (idx) => {
    stopSpeaking();
    setSetIdx(idx);
    setQueue(sets[idx] || []);
    setMastered(0);
    setPicked(null);
    setShowHint(false);
    setShowDoubts(false);
  };

  if (!current) {
    return (
      <Card className="p-6 text-center">
        <CheckCircle2 className="mx-auto text-mint-600" size={38} aria-hidden="true" />
        <h3 className="mt-2 text-lg font-extrabold text-ink">
          Mastered {currentSet.length} / {currentSet.length}!
        </h3>
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          {setIdx + 1 < sets.length ? (
            <Button onClick={() => switchSet(setIdx + 1)}>Next: Set {setIdx + 2} →</Button>
          ) : (
            <Button onClick={() => switchSet(0)}>Practice Again</Button>
          )}
        </div>
      </Card>
    );
  }

  const ok = picked !== null && picked === question.answer;

  return (
    <div className="space-y-3">
      {sets.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 py-0.5">
          {sets.map((s, idx) => (
            <button
              key={`om-qset-${idx}`}
              type="button"
              onClick={() => switchSet(idx)}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-extrabold leading-none transition',
                idx === setIdx ? 'bg-brand-600 text-white' : 'border border-line bg-white text-ink-soft',
              )}
            >
              Set {idx + 1}
            </button>
          ))}
        </div>
      )}

      {topicKey === 'compound' && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-extrabold text-ink-muted uppercase tracking-wider">Quiz mode:</span>
          {[
            { id: 'mixed', label: 'Mixed' },
            { id: 'pattern_to_word', label: 'Pattern → Word' },
            { id: 'word_to_pattern', label: 'Word → Pattern' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => {
                setCompoundMode(m.id);
                setPicked(null);
              }}
              className={cn(
                'shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-xs font-bold transition',
                compoundMode === m.id ? 'bg-ink text-white' : 'bg-white text-ink-soft ring-1 ring-line',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}

      <Card className="space-y-4 p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold">
          <span className="text-ink-soft">
            {mastered} / {currentSet.length} mastered
          </span>
          {(current.hint || current.meaning_ta) && !picked && (
            <button
              type="button"
              onClick={() => setShowHint((h) => !h)}
              className="inline-flex items-center gap-1 rounded-full bg-sun-50 px-2.5 py-1 text-[11px] font-bold text-sun-800 ring-1 ring-sun-200"
            >
              <Lightbulb size={12} aria-hidden="true" /> Hint
            </button>
          )}
        </div>
        <ProgressBar value={currentSet.length ? (mastered / currentSet.length) * 100 : 0} />

        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 className="text-xl font-extrabold text-ink sm:text-2xl">{question.prompt}</h2>
            {question.instruction && (
              <p className="mt-1 text-[11px] font-bold text-brand-600 uppercase tracking-wider">
                {question.instruction}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => speakText(String(question.prompt || '').replace(/___/g, 'blank'), { speed, voiceName })}
            className="shrink-0 rounded-lg border border-line bg-paper p-2 text-ink-soft hover:text-brand-700"
            aria-label="Listen question"
          >
            <Volume2 size={16} />
          </button>
        </div>

        <RelatedWords item={current} allItems={allItems || items} speed={speed} voiceName={voiceName} />

        {showHint && !picked && (
          <p className="rounded-xl bg-sun-50 px-3 py-1.5 text-xs font-bold text-sun-900">
            Hint: {current.meaning_ta || current.hint}
          </p>
        )}

        <div className="grid gap-2.5 sm:grid-cols-2">
          {question.options.map((opt, i) => {
            const selected = picked === opt;
            const rightOpt = opt === question.answer;
            let cls = 'border-line bg-white text-ink hover:border-brand-300';
            if (picked !== null) {
              if (rightOpt) cls = 'border-mint-500 bg-mint-50 text-mint-900';
              else if (selected) cls = 'border-rose-400 bg-rose-50 text-rose-800';
              else cls = 'border-line bg-paper/50 text-ink-muted';
            }
            return (
              <div key={`${opt}-${i}`} className={cn('flex items-stretch rounded-xl border transition', cls)}>
                <button
                  type="button"
                  disabled={picked !== null}
                  onClick={() => {
                    setPicked(opt);
                    if (opt === question.answer) {
                      onMastered(current.slug);
                      if (getSavedAutoPlay()) {
                        speakAnswerThenTamil(question.answer, current.meaning_ta, { speed, voiceName });
                      }
                    }
                  }}
                  className="flex flex-1 items-start gap-2.5 px-3.5 py-3 text-left text-sm font-bold"
                >
                  <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-paper text-[11px] font-extrabold text-ink-soft">
                    {String.fromCharCode(65 + i)}
                  </span>
                  <span className="flex-1">{opt}</span>
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakText(opt, { speed, voiceName });
                  }}
                  className="flex shrink-0 items-center px-2.5 text-ink-muted hover:text-brand-700"
                  aria-label={`Listen option ${opt}`}
                >
                  <Volume2 size={14} aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>

        {picked !== null && (
          <div
            className={cn(
              'space-y-1.5 rounded-2xl border p-4',
              ok ? 'border-mint-200 bg-mint-50' : 'border-rose-200 bg-rose-50',
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p
                className={cn(
                  'inline-flex items-center gap-1.5 text-sm font-extrabold',
                  ok ? 'text-mint-800' : 'text-rose-800',
                )}
              >
                {ok ? <CheckCircle2 size={16} /> : <XCircle size={16} />}
                {ok ? 'Correct!' : 'Not yet — this one will come back!'}
              </p>
              <Button
                size="sm"
                onClick={() => {
                  stopSpeaking();
                  if (ok) {
                    setMastered((m) => m + 1);
                    setQueue((q) => q.slice(1));
                  } else {
                    setQueue((q) => [...q.slice(1), current]);
                  }
                  setPicked(null);
                  setShowHint(false);
                }}
              >
                Next →
              </Button>
            </div>
            {!ok && <p className="text-sm font-bold text-ink">Answer: {question.answer}</p>}
            {current.hint && <p className="text-xs font-medium text-ink-soft">{current.hint}</p>}
            <ItemInsightBox item={current} speed={speed} voiceName={voiceName} compact />
            <RelatedWords item={current} allItems={allItems || items} speed={speed} voiceName={voiceName} compact />
          </div>
        )}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="ghost" onClick={() => setShowDoubts((d) => !d)} aria-label="Open doubts feature">
            <MessageSquareQuote size={14} aria-hidden="true" /> {showDoubts ? 'Hide doubt note' : 'Save a doubt'}
          </Button>
        </div>
        {showDoubts && (
          <Card className="mt-3 rounded-xl border border-line bg-paper/50 p-4">
            <p className="text-xs font-bold text-ink-soft">Got a doubt? Save it here:</p>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={doubtText}
                onChange={(e) => setDoubtText(e.target.value)}
                placeholder="Type your doubt or question..."
                className="w-full flex-1 rounded-xl border border-line bg-paper/40 px-3 py-2 text-sm text-ink focus:border-brand-400 focus:bg-white focus:outline-none"
              />
              <Button
                size="sm"
                onClick={() => {
                  const text = doubtText.trim();
                  if (!text) return;
                  const next = [
                    ...doubts,
                    { slug: current.slug, prompt: current.prompt, text, at: new Date().toISOString() },
                  ];
                  setDoubts(next);
                  saveDoubts(next);
                  setDoubtText('');
                }}
              >
                Save
              </Button>
            </div>
            {doubts.filter((d) => d.slug === current.slug).length > 0 && (
              <ul className="mt-2 space-y-1 text-xs font-medium text-ink-soft">
                {doubts
                  .filter((d) => d.slug === current.slug)
                  .slice(-3)
                  .map((d) => (
                    <li key={`${d.slug}-${d.at}`} className="rounded-lg bg-white px-2.5 py-1.5 ring-1 ring-line">
                      {d.text}
                    </li>
                  ))}
              </ul>
            )}
          </Card>
        )}
      </Card>
    </div>
  );
}

function OneMarkMatch({ items, speed, voiceName, onMatched, seedPrefix }) {
  const pairs = useMemo(() => buildMatchPairs(items, seedPrefix || 'onemark-match'), [items, seedPrefix]);
  return (
    <MatchQuiz
      pairs={pairs}
      roundSize={5}
      seedPrefix={seedPrefix || 'onemark-match'}
      speed={speed}
      voiceName={voiceName}
      onMatched={onMatched}
      leftLabel="Question"
      rightLabel="Answer"
    />
  );
}
