import { useEffect, useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  ClipboardCheck,
  FileText,
  Lightbulb,
  ListOrdered,
  Puzzle,
  RotateCcw,
  Sparkles,
  ThumbsUp,
  Volume2,
  XCircle,
} from 'lucide-react';

import { useExamParagraphs } from '../../features/exam/hooks';
import { examService } from '../../services/examService';
import { Badge, Button, Card, EmptyState, PageLoader, ProgressBar } from '../../components/ui';
import VoiceControls from '../../components/VoiceControls';
import {
  getSavedAutoPlay,
  getSavedVoiceName,
  getSavedVoiceSpeed,
  preloadAudioPriority,
  setSavedVoiceSpeed,
  speakText,
  stopSpeaking,
} from '../../utils/tts';
import { cn } from '../../utils/cn';

const CATEGORY_META = {
  prose: { label: 'Prose · Q.41', tone: 'brand', strip: 'bg-brand-500' },
  poem: { label: 'Poem · Q.42', tone: 'mint', strip: 'bg-mint-500' },
  supplementary: { label: 'Supplementary · Q.43', tone: 'sun', strip: 'bg-sun-400' },
};

function shuffle(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

function highlightKeywords(sentence, keywords = []) {
  if (!sentence || !Array.isArray(keywords) || keywords.length === 0) return sentence;
  const escaped = keywords
    .filter(Boolean)
    .sort((a, b) => b.length - a.length)
    .map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  if (escaped.length === 0) return sentence;
  const regex = new RegExp(`(${escaped.join('|')})`, 'gi');
  return sentence.split(regex).map((part, idx) =>
    idx % 2 === 1 ? (
      <mark key={idx} className="rounded bg-sun-200/80 px-1 py-0.5 font-extrabold text-ink">
        {part}
      </mark>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

function maskBlank(sentence, blankWord) {
  if (!sentence || !blankWord) return sentence;
  const escaped = blankWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'i');
  const parts = sentence.split(regex);
  if (parts.length < 2) return `${sentence} [ _____ ]`;
  return parts.map((part, idx) =>
    idx % 2 === 1 ? (
      <span
        key={idx}
        className="mx-1 inline-block min-w-[90px] rounded-lg border-b-2 border-brand-500 bg-brand-50 px-2.5 py-0.5 text-center font-extrabold text-brand-700"
      >
        _____
      </span>
    ) : (
      <span key={idx}>{part}</span>
    ),
  );
}

function recordParagraphStep(paragraphId, activityType, { score = null, maxScore = null, isCorrect = true } = {}) {
  return examService
    .recordBatchAttempts([
      {
        item_kind: 'paragraph',
        item_id: paragraphId,
        activity_type: activityType,
        score,
        max_score: maxScore,
        is_correct: isCorrect,
      },
    ])
    .catch(() => {});
}

function updateCachedParagraphProgress(
  queryClient,
  paragraphId,
  activityType,
  { score = null, isCorrect = true } = {},
) {
  queryClient.setQueryData(['exam', 'paragraphs'], (prev) => {
    if (!Array.isArray(prev)) return prev;
    return prev.map((p) => {
      if (p.paragraph_id !== paragraphId) return p;
      const nextSteps = new Set(p.completed_steps || []);
      if (isCorrect) nextSteps.add(activityType);
      const nextBest =
        activityType === 'self_check' && score !== null
          ? p.best_score === null || p.best_score === undefined
            ? score
            : Math.max(p.best_score, score)
          : p.best_score;
      return { ...p, completed_steps: [...nextSteps], best_score: nextBest };
    });
  });
}

export default function ParagraphsPage() {
  const queryClient = useQueryClient();
  const [speed, setSpeed] = useState(() => getSavedVoiceSpeed());
  const [voiceName, setVoiceName] = useState(() => getSavedVoiceName());
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [active, setActive] = useState(null); // { paragraph, mode }

  const paragraphsQuery = useExamParagraphs();

  useEffect(() => () => stopSpeaking(), []);

  const handleSpeedChange = (next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  };

  if (paragraphsQuery.isLoading) return <PageLoader label="Loading 5-Mark Paragraphs…" />;

  const allParagraphs = Array.isArray(paragraphsQuery.data) ? paragraphsQuery.data : [];
  const filtered =
    categoryFilter === 'all' ? allParagraphs : allParagraphs.filter((p) => p.category === categoryFilter);

  const openStep = (paragraph, mode) => {
    stopSpeaking();
    setActive({ paragraph, mode });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const goHome = () => {
    stopSpeaking();
    setActive(null);
  };

  const markComplete = (paragraphId, activityType, meta) => {
    // 0ms instant optimistic cache update — zero waiting on remote refetch!
    updateCachedParagraphProgress(queryClient, paragraphId, activityType, meta);
    // Background persist to Supabase
    recordParagraphStep(paragraphId, activityType, meta);
  };

  const activeIdx = active ? allParagraphs.findIndex((p) => p.paragraph_id === active.paragraph.paragraph_id) : -1;
  const nextParagraph = activeIdx >= 0 && activeIdx < allParagraphs.length - 1 ? allParagraphs[activeIdx + 1] : null;

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          {active && (
            <Button size="sm" variant="secondary" onClick={goHome} className="mt-0.5 shrink-0">
              <ArrowLeft size={16} aria-hidden="true" /> Paragraphs
            </Button>
          )}
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              {active ? active.paragraph.title : '5-Mark Paragraphs (PDF Q.41–43)'}
            </h1>
            <p className="font-tamil mt-0.5 text-xs text-ink-soft">
              {active
                ? `${active.paragraph.question_no} · சின்ன சின்ன வாக்கியங்களாக எளிதாக கற்று 5/5 மதிப்பெண் பெறுங்கள்!`
                : 'Prose (3), Poem (3), Supplementary (3) — மொத்தம் 9 முக்கியமான 5-மதிப்பெண் பத்திகள்.'}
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

      {allParagraphs.length === 0 ? (
        <EmptyState
          icon={FileText}
          title="No 5-mark paragraphs published yet"
          description="Ask your teacher to seed the PDF 5-mark paragraphs first."
        />
      ) : !active ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter paragraphs">
            {[
              { id: 'all', label: `All (${allParagraphs.length})` },
              { id: 'prose', label: 'Prose · Q.41' },
              { id: 'poem', label: 'Poem · Q.42' },
              { id: 'supplementary', label: 'Supplementary · Q.43' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCategoryFilter(tab.id)}
                className={cn(
                  'rounded-xl border px-3.5 py-2 text-xs font-extrabold transition',
                  categoryFilter === tab.id
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-line bg-white text-ink-soft hover:border-brand-300',
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((p) => {
              const meta = CATEGORY_META[p.category] || CATEGORY_META.prose;
              const done = new Set(p.completed_steps || []);
              const nextStep = !done.has('story_card')
                ? 'story'
                : !done.has('fill_keyword')
                  ? 'fill'
                  : !done.has('put_in_order')
                    ? 'order'
                    : 'check';

              return (
                <Card
                  key={p.paragraph_id}
                  className="relative flex flex-col overflow-hidden p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift sm:p-5"
                >
                  <span className={cn('absolute inset-x-0 top-0 h-1', meta.strip)} aria-hidden="true" />
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <Badge tone={meta.tone}>{meta.label}</Badge>
                    {p.best_score !== null && p.best_score !== undefined && (
                      <Badge tone="mint">Best: {p.best_score}/5</Badge>
                    )}
                  </div>
                  <h2 className="mt-3 text-base font-extrabold text-ink">{p.title}</h2>
                  <p className="mt-0.5 text-[11px] font-semibold text-ink-muted">
                    {p.author ? `${p.author} · ` : ''}
                    {p.bullets.length} key points
                    {p.moral ? ' · + Moral' : ''}
                  </p>
                  <div className="mt-4 grid grid-cols-2 gap-2 pt-1">
                    <Button
                      size="sm"
                      variant={nextStep === 'story' ? 'primary' : 'secondary'}
                      onClick={() => openStep(p, 'story')}
                    >
                      {done.has('story_card') ? (
                        <CheckCircle2 size={14} className="text-mint-600" aria-hidden="true" />
                      ) : (
                        <BookOpen size={14} aria-hidden="true" />
                      )}
                      1. Story
                    </Button>
                    <Button
                      size="sm"
                      variant={nextStep === 'fill' ? 'primary' : 'secondary'}
                      onClick={() => openStep(p, 'fill')}
                    >
                      {done.has('fill_keyword') ? (
                        <CheckCircle2 size={14} className="text-mint-600" aria-hidden="true" />
                      ) : (
                        <Puzzle size={14} aria-hidden="true" />
                      )}
                      2. Fill
                    </Button>
                    <Button
                      size="sm"
                      variant={nextStep === 'order' ? 'primary' : 'secondary'}
                      onClick={() => openStep(p, 'order')}
                    >
                      {done.has('put_in_order') ? (
                        <CheckCircle2 size={14} className="text-mint-600" aria-hidden="true" />
                      ) : (
                        <ListOrdered size={14} aria-hidden="true" />
                      )}
                      3. Order
                    </Button>
                    <Button
                      size="sm"
                      variant={nextStep === 'check' ? 'primary' : 'secondary'}
                      onClick={() => openStep(p, 'check')}
                    >
                      {done.has('self_check') ? (
                        <CheckCircle2 size={14} className="text-mint-600" aria-hidden="true" />
                      ) : (
                        <ClipboardCheck size={14} aria-hidden="true" />
                      )}
                      4. 5-Mark
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ) : active.mode === 'story' ? (
        <StoryCardsStep
          key={`story-${active.paragraph.paragraph_id}`}
          paragraph={active.paragraph}
          speed={speed}
          onComplete={markComplete}
          onNext={() => openStep(active.paragraph, 'fill')}
          onBack={goHome}
        />
      ) : active.mode === 'fill' ? (
        <FillKeywordStep
          key={`fill-${active.paragraph.paragraph_id}`}
          paragraph={active.paragraph}
          speed={speed}
          onComplete={markComplete}
          onNext={() => openStep(active.paragraph, 'order')}
          onBack={goHome}
        />
      ) : active.mode === 'order' ? (
        <PutInOrderStep
          key={`order-${active.paragraph.paragraph_id}`}
          paragraph={active.paragraph}
          onComplete={markComplete}
          onNext={() => openStep(active.paragraph, 'check')}
          onBack={goHome}
        />
      ) : (
        <SelfCheckStep
          key={`check-${active.paragraph.paragraph_id}`}
          paragraph={active.paragraph}
          nextParagraph={nextParagraph}
          speed={speed}
          onComplete={markComplete}
          onNextParagraph={nextParagraph ? () => openStep(nextParagraph, 'story') : null}
          onBack={goHome}
        />
      )}
    </div>
  );
}

function StoryCardsStep({ paragraph, speed, onComplete, onNext, onBack }) {
  const [queue, setQueue] = useState(() => paragraph.bullets.map((b, i) => ({ ...b, idx: i })));
  const [gotCount, setGotCount] = useState(0);
  const [notice, setNotice] = useState('');
  const [done, setDone] = useState(false);

  const total = paragraph.bullets.length;
  const current = queue[0];

  useEffect(() => {
    const items = [];
    for (const b of [queue[0], queue[1]]) {
      if (!b) continue;
      if (b.en) items.push({ text: b.en, lang: 'en' });
      if (b.ta) items.push({ text: b.ta, lang: 'ta' });
    }
    if (items.length) preloadAudioPriority(items);
  }, [queue]);

  const handleMark = (status) => {
    const rest = queue.slice(1);
    if (status === 'got_it') {
      setGotCount((c) => c + 1);
      setNotice('');
      if (rest.length === 0) {
        onComplete(paragraph.paragraph_id, 'story_card', { score: total, maxScore: total, isCorrect: true });
        setDone(true);
      } else {
        setQueue(rest);
      }
    } else {
      setQueue([...rest, current]);
      setNotice(`Point ${current.idx + 1} added back — we'll show it again until you tap Got It!`);
    }
  };

  if (done) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-50 text-mint-700">
          <CheckCircle2 size={30} aria-hidden="true" />
        </div>
        <Badge tone="mint" className="mt-3">
          Step 1 Done
        </Badge>
        <h2 className="mt-3 text-2xl font-extrabold text-ink">All {total} story points read!</h2>
        <p className="font-tamil mt-1 text-sm text-ink-soft">
          அருமை! இப்போது Fill Keyword விளையாட்டில் முக்கியச் சொற்களைப் பழகுங்கள்.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={onNext} className="bg-mint-600 hover:bg-mint-700">
            Next: 2. Fill Keyword <ChevronRight size={18} aria-hidden="true" />
          </Button>
          <Button size="lg" variant="secondary" onClick={onBack}>
            Back to List
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-muted">
        <Badge tone="brand">
          Step 1: Story Cards · {gotCount}/{total} Got It
        </Badge>
        <span>
          Point {current.idx + 1} of {total}
        </span>
      </div>

      <ProgressBar value={Math.round((gotCount / total) * 100)} tone="brand" label="Story card progress" />

      {notice && (
        <p className="rounded-xl border border-sun-200 bg-sun-50 px-3.5 py-2 text-xs font-bold text-sun-800">
          {notice}
        </p>
      )}

      <Card className="space-y-4 p-6 sm:p-8">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="neutral">Exam Question</Badge>
          <Button size="sm" variant="secondary" onClick={() => speakText(current.en, { speed })}>
            <Volume2 size={15} aria-hidden="true" /> Listen
          </Button>
        </div>
        <p className="text-xs font-semibold text-ink-muted">{paragraph.prompt}</p>

        <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-5">
          <p className="text-lg font-bold leading-relaxed text-ink sm:text-xl">
            {highlightKeywords(current.en, current.keywords)}
          </p>
          <div className="mt-3 flex items-start justify-between gap-2">
            <p className="font-tamil text-sm font-semibold text-brand-800 sm:text-base">{current.ta}</p>
            {current.ta && (
              <button
                type="button"
                onClick={() => speakText(current.ta, { lang: 'ta-IN', speed })}
                className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 text-[11px] font-bold text-sun-800 ring-1 ring-sun-200 hover:bg-sun-50"
                aria-label="Listen Tamil explanation"
              >
                <Volume2 size={12} aria-hidden="true" /> தமிழ்
              </button>
            )}
          </div>
        </div>

        {current.keywords?.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 text-xs">
            <span className="inline-flex items-center gap-1 font-extrabold text-sun-900">
              <Sparkles size={13} aria-hidden="true" /> Magic Keywords:
            </span>
            {current.keywords.map((kw) => (
              <span key={kw} className="rounded-lg bg-sun-100 px-2 py-0.5 font-bold text-sun-900">
                {kw}
              </span>
            ))}
          </div>
        )}
      </Card>

      <div className="flex flex-wrap justify-end gap-2">
        <Button
          variant="secondary"
          onClick={() => handleMark('hard')}
          className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
        >
          <RotateCcw size={15} aria-hidden="true" /> Hard
        </Button>
        <Button onClick={() => handleMark('got_it')} className="bg-mint-600 hover:bg-mint-700">
          <ThumbsUp size={15} aria-hidden="true" /> Got It
        </Button>
      </div>
    </div>
  );
}

function FillKeywordStep({ paragraph, speed, onComplete, onNext, onBack }) {
  const initialQueue = useMemo(
    () =>
      paragraph.bullets.map((b, i) => ({
        ...b,
        idx: i,
        options: shuffle(b.blank_options),
      })),
    [paragraph],
  );
  const [queue, setQueue] = useState(initialQueue);
  const [mastered, setMastered] = useState(() => new Set());
  const [firstMiss, setFirstMiss] = useState(() => new Set());
  const [picked, setPicked] = useState(null);
  const [showHint, setShowHint] = useState(false);
  const [done, setDone] = useState(false);

  const total = paragraph.bullets.length;
  const current = queue[0];

  useEffect(() => {
    const items = [];
    for (const b of [queue[0], queue[1]]) {
      if (!b) continue;
      if (b.en) items.push({ text: b.en, lang: 'en' });
      if (b.ta) items.push({ text: b.ta, lang: 'ta' });
    }
    if (items.length) preloadAudioPriority(items);
  }, [queue]);
  const isRight = picked && current && picked.toLowerCase() === current.blank_word.toLowerCase();

  const handlePick = (opt) => {
    if (picked) return;
    setPicked(opt);
    const ok = opt.toLowerCase() === current.blank_word.toLowerCase();
    if (ok) {
      setMastered((prev) => new Set([...prev, current.idx]));
    } else {
      setFirstMiss((prev) => new Set([...prev, current.idx]));
    }
  };

  const handleNext = () => {
    const rest = queue.slice(1);
    const ok = picked && picked.toLowerCase() === current.blank_word.toLowerCase();
    setPicked(null);
    setShowHint(false);
    if (ok) {
      if (rest.length === 0) {
        onComplete(paragraph.paragraph_id, 'fill_keyword', {
          score: total - firstMiss.size,
          maxScore: total,
          isCorrect: true,
        });
        setDone(true);
      } else {
        setQueue(rest);
      }
    } else {
      setQueue([...rest, { ...current, options: shuffle(current.blank_options) }]);
    }
  };

  if (done) {
    const firstTry = Math.max(0, total - firstMiss.size);
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-50 text-mint-700">
          <CheckCircle2 size={30} aria-hidden="true" />
        </div>
        <Badge tone="mint" className="mt-3">
          Step 2 Done
        </Badge>
        <h2 className="mt-3 text-2xl font-extrabold text-ink">All {total} keywords mastered!</h2>
        <p className="mt-1 text-sm font-bold text-brand-700">
          Got right first try: {firstTry}/{total}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={onNext} className="bg-mint-600 hover:bg-mint-700">
            Next: 3. Put in Order <ChevronRight size={18} aria-hidden="true" />
          </Button>
          <Button size="lg" variant="secondary" onClick={onBack}>
            Back to List
          </Button>
        </div>
      </Card>
    );
  }

  const toRetryCount = [...firstMiss].filter((i) => !mastered.has(i)).length;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-muted">
        <Badge tone="mint">
          Step 2: Fill Keyword · {mastered.size}/{total} mastered
        </Badge>
        {toRetryCount > 0 && <Badge tone="sun">To retry: {toRetryCount}</Badge>}
      </div>

      <ProgressBar value={Math.round((mastered.size / total) * 100)} tone="mint" label="Keyword quiz progress" />

      <Card className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs font-bold text-ink-muted">Tap the missing magic keyword:</p>
          <div className="flex gap-2">
            <Button size="sm" variant="secondary" onClick={() => speakText(current.en, { speed })}>
              <Volume2 size={14} aria-hidden="true" /> Listen
            </Button>
            {!picked && (
              <Button size="sm" variant="secondary" onClick={() => setShowHint((h) => !h)}>
                <Lightbulb size={14} aria-hidden="true" /> Hint (தமிழ்)
              </Button>
            )}
          </div>
        </div>

        <p className="mt-4 rounded-2xl border border-line bg-paper p-4 text-lg font-bold leading-relaxed text-ink">
          {picked ? highlightKeywords(current.en, [current.blank_word]) : maskBlank(current.en, current.blank_word)}
        </p>

        {showHint && !picked && (
          <p className="font-tamil mt-3 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-sm font-semibold text-sun-800">
            தமிழ் குறிப்பு: {current.ta}
          </p>
        )}

        <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
          {current.options.map((opt, i) => {
            const letter = ['A', 'B', 'C', 'D'][i];
            const isCorrectOpt = picked && opt.toLowerCase() === current.blank_word.toLowerCase();
            const isWrongOpt = picked === opt && !isCorrectOpt;
            return (
              <button
                key={opt}
                type="button"
                disabled={Boolean(picked)}
                onClick={() => handlePick(opt)}
                className={cn(
                  'flex items-center gap-3 rounded-xl border-2 px-3.5 py-3 text-left text-sm font-bold transition disabled:cursor-default sm:text-base',
                  isCorrectOpt
                    ? 'border-mint-500 bg-mint-50 text-mint-900'
                    : isWrongOpt
                      ? 'border-rose-400 bg-rose-50 text-rose-900'
                      : 'border-line bg-white hover:border-brand-300',
                )}
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold',
                    isCorrectOpt
                      ? 'bg-mint-600 text-white'
                      : isWrongOpt
                        ? 'bg-rose-600 text-white'
                        : 'bg-paper-deep text-ink-soft',
                  )}
                >
                  {letter}
                </span>
                <span>{opt}</span>
              </button>
            );
          })}
        </div>

        {picked && (
          <div
            className={cn(
              'mt-4 flex items-center justify-between gap-3 rounded-2xl border p-4',
              isRight ? 'border-mint-200 bg-mint-50' : 'border-rose-200 bg-rose-50',
            )}
          >
            <div className="flex min-w-0 items-center gap-2 text-sm font-extrabold text-ink">
              {isRight ? (
                <CheckCircle2 size={20} className="shrink-0 text-mint-700" aria-hidden="true" />
              ) : (
                <XCircle size={20} className="shrink-0 text-rose-700" aria-hidden="true" />
              )}
              <span>
                {isRight ? `Correct! "${current.blank_word}"` : `Answer: "${current.blank_word}" — will repeat!`}
              </span>
            </div>
            <Button size="sm" onClick={handleNext} className="shrink-0">
              {isRight && queue.length === 1 ? 'Finish step' : 'Next'}
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}

function PutInOrderStep({ paragraph, onComplete, onNext, onBack }) {
  // Pick 5 evenly spaced bullets so the order game is always bite-sized for a 10-year-old
  const selectedBullets = useMemo(() => {
    const all = paragraph.bullets.map((b, i) => ({ ...b, order: i }));
    if (all.length <= 5) return all;
    const step = (all.length - 1) / 4;
    const indices = [...new Set([0, 1, 2, 3, 4].map((k) => Math.round(k * step)))];
    return indices.map((i) => all[i]);
  }, [paragraph]);

  const [pool, setPool] = useState(() => shuffle(selectedBullets));
  const [chosen, setChosen] = useState([]);
  const [checked, setChecked] = useState(null); // null | { ok, wrongSet }

  const handleTapPool = (item) => {
    if (checked) return;
    setPool((prev) => prev.filter((p) => p.order !== item.order));
    setChosen((prev) => [...prev, item]);
  };

  const handleUndo = (item) => {
    if (checked?.ok) return;
    setChecked(null);
    setChosen((prev) => prev.filter((p) => p.order !== item.order));
    setPool((prev) => [...prev, item]);
  };

  const handleCheck = () => {
    const expected = selectedBullets.map((b) => b.order);
    const wrongSet = new Set();
    chosen.forEach((item, i) => {
      if (item.order !== expected[i]) wrongSet.add(i);
    });
    const ok = wrongSet.size === 0;
    setChecked({ ok, wrongSet });
    if (ok) {
      onComplete(paragraph.paragraph_id, 'put_in_order', {
        score: selectedBullets.length,
        maxScore: selectedBullets.length,
        isCorrect: true,
      });
    }
  };

  const handleReset = () => {
    setPool(shuffle(selectedBullets));
    setChosen([]);
    setChecked(null);
  };

  return (
    <Card className="mx-auto max-w-2xl space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone="brand">Step 3: Put the Story in Order ({selectedBullets.length} sentences)</Badge>
        <Button size="sm" variant="secondary" onClick={handleReset}>
          <RotateCcw size={14} aria-hidden="true" /> Reset
        </Button>
      </div>
      <p className="font-tamil text-xs text-ink-soft">கீழே உள்ள வாக்கியங்களை சரியான கதை வரிசையில் தட்டி அடுக்குங்கள்!</p>

      {/* Chosen slots */}
      <div className="space-y-2 rounded-2xl border-2 border-dashed border-brand-200 bg-brand-50/30 p-3">
        <p className="text-[11px] font-extrabold uppercase tracking-wide text-brand-700">Your Story Order</p>
        {chosen.length === 0 ? (
          <p className="py-3 text-center text-xs font-semibold text-ink-muted">Tap sentence 1 below to start…</p>
        ) : (
          chosen.map((item, idx) => {
            const isWrong = checked?.wrongSet?.has(idx);
            return (
              <button
                key={item.order}
                type="button"
                onClick={() => handleUndo(item)}
                className={cn(
                  'flex w-full items-start gap-2.5 rounded-xl border-2 bg-white px-3 py-2.5 text-left text-sm font-semibold transition',
                  checked?.ok
                    ? 'border-mint-400 bg-mint-50'
                    : isWrong
                      ? 'border-rose-400 bg-rose-50'
                      : 'border-brand-300 hover:border-rose-300',
                )}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-extrabold text-white">
                  {idx + 1}
                </span>
                <span className="flex-1 text-ink">{item.en}</span>
              </button>
            );
          })
        )}
      </div>

      {/* Remaining shuffled pool */}
      {pool.length > 0 && (
        <div className="space-y-2">
          <p className="text-[11px] font-extrabold uppercase tracking-wide text-ink-muted">Tap to add next</p>
          {pool.map((item) => (
            <button
              key={item.order}
              type="button"
              onClick={() => handleTapPool(item)}
              className="w-full rounded-xl border-2 border-line bg-white px-3.5 py-3 text-left text-sm font-semibold text-ink transition hover:border-brand-400 hover:bg-brand-50/40"
            >
              {item.en}
            </button>
          ))}
        </div>
      )}

      {checked && (
        <div
          className={cn(
            'rounded-2xl border p-4 text-sm font-extrabold',
            checked.ok ? 'border-mint-200 bg-mint-50 text-mint-900' : 'border-rose-200 bg-rose-50 text-rose-800',
          )}
        >
          {checked.ok
            ? 'Perfect story order! Great memory!'
            : 'Almost there! Tap any red sentence to remove and try again.'}
        </div>
      )}

      <div className="flex flex-wrap justify-between gap-2 pt-2">
        <Button variant="secondary" onClick={onBack}>
          Back to List
        </Button>
        {checked?.ok ? (
          <Button onClick={onNext} className="bg-mint-600 hover:bg-mint-700">
            Next: 4. 5-Mark Check <ChevronRight size={16} aria-hidden="true" />
          </Button>
        ) : (
          <Button disabled={pool.length > 0} onClick={handleCheck}>
            Check Order
          </Button>
        )}
      </div>
    </Card>
  );
}

function SelfCheckStep({ paragraph, nextParagraph, speed, onComplete, onNextParagraph, onBack }) {
  const [checkedIdx, setCheckedIdx] = useState(() => new Set());
  const [moralRemembered, setMoralRemembered] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [savedScore, setSavedScore] = useState(null);

  const total = paragraph.bullets.length;
  const togglePoint = (i) => {
    setCheckedIdx((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  // Compute score out of 5 marks cleanly
  const rawScore = Math.round((checkedIdx.size / total) * (paragraph.moral ? 4 : 5));
  const scoreOutOf5 = Math.min(5, rawScore + (paragraph.moral && moralRemembered ? 1 : 0));

  const handleSave = () => {
    setSavedScore(scoreOutOf5);
    onComplete(paragraph.paragraph_id, 'self_check', {
      score: scoreOutOf5,
      maxScore: 5,
      isCorrect: scoreOutOf5 >= 4,
    });
  };

  const fullText = [...paragraph.bullets.map((b) => b.en), paragraph.moral ? `Moral: ${paragraph.moral}` : '']
    .filter(Boolean)
    .join(' ');

  return (
    <Card className="mx-auto max-w-2xl space-y-4 p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone="brand">Step 4: 5-Mark Self-Check</Badge>
        <Badge tone={scoreOutOf5 >= 4 ? 'mint' : 'sun'}>Score: {scoreOutOf5} / 5 marks</Badge>
      </div>

      <div className="rounded-2xl border border-line bg-paper p-4">
        <p className="text-xs font-extrabold uppercase tracking-wide text-ink-muted">Exam Question</p>
        <p className="mt-1 text-sm font-bold text-ink">{paragraph.prompt}</p>
      </div>

      <p className="font-tamil text-xs font-semibold text-brand-800">
        முதலில் விடையைச் சொல்லி/எழுதி பாருங்கள். பின்னர் கீழே உள்ள ஒவ்வொரு வரியையும் நினைவில் வைத்திருந்தால் டிக் செய்யுங்கள்!
      </p>

      {!revealed ? (
        <div className="flex flex-wrap gap-2">
          <Button
            size="lg"
            onClick={() => {
              setRevealed(true);
              if (getSavedAutoPlay() && fullText) speakText(fullText, { speed });
            }}
          >
            Reveal key points to check myself
          </Button>
        </div>
      ) : (
        <>
          <div className="flex justify-end">
            <Button size="sm" variant="secondary" onClick={() => speakText(fullText, { speed })}>
              <Volume2 size={15} aria-hidden="true" /> Read full answer
            </Button>
          </div>
          <div className="space-y-2">
            {paragraph.bullets.map((b, i) => {
              const isTicked = checkedIdx.has(i);
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => togglePoint(i)}
                  className={cn(
                    'flex w-full items-start gap-3 rounded-xl border-2 px-3.5 py-3 text-left transition',
                    isTicked ? 'border-mint-400 bg-mint-50' : 'border-line bg-white hover:border-brand-300',
                  )}
                >
                  <span
                    className={cn(
                      'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-xs font-extrabold',
                      isTicked ? 'border-mint-600 bg-mint-600 text-white' : 'border-line bg-white text-transparent',
                    )}
                  >
                    ✓
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-ink">{highlightKeywords(b.en, b.keywords)}</p>
                    <p className="font-tamil mt-0.5 text-xs text-ink-soft">{b.ta}</p>
                  </div>
                </button>
              );
            })}

            {paragraph.moral && (
              <button
                type="button"
                onClick={() => setMoralRemembered((m) => !m)}
                className={cn(
                  'flex w-full items-start gap-3 rounded-xl border-2 px-3.5 py-3 text-left transition',
                  moralRemembered ? 'border-sun-400 bg-sun-50' : 'border-dashed border-sun-300 bg-sun-50/40',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 text-xs font-extrabold',
                    moralRemembered
                      ? 'border-sun-600 bg-sun-600 text-white'
                      : 'border-sun-400 bg-white text-transparent',
                  )}
                >
                  ✓
                </span>
                <div className="flex flex-1 items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-extrabold text-sun-900">Moral (+1 mark): {paragraph.moral}</p>
                    {paragraph.moral_ta && (
                      <p className="font-tamil mt-0.5 text-xs text-sun-800">{paragraph.moral_ta}</p>
                    )}
                  </div>
                  {paragraph.moral_ta && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        speakText(paragraph.moral_ta, { lang: 'ta-IN', speed });
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          e.stopPropagation();
                          speakText(paragraph.moral_ta, { lang: 'ta-IN', speed });
                        }
                      }}
                      className="inline-flex shrink-0 items-center gap-0.5 rounded-md bg-white px-1.5 py-0.5 text-[10px] font-bold text-sun-800 ring-1 ring-sun-200 hover:bg-sun-100"
                      aria-label="Listen Tamil moral"
                    >
                      <Volume2 size={11} aria-hidden="true" /> தமிழ்
                    </span>
                  )}
                </div>
              </button>
            )}

            {!paragraph.moral && paragraph.moral_ta && (
              <div className="flex items-start justify-between gap-3 rounded-xl border border-sun-200 bg-sun-50/70 px-3.5 py-3">
                <div>
                  <p className="text-[11px] font-extrabold uppercase tracking-wide text-sun-900">
                    Core Message · மையக்கருத்து
                  </p>
                  <p className="font-tamil mt-0.5 text-xs font-bold text-sun-900">{paragraph.moral_ta}</p>
                </div>
                <button
                  type="button"
                  onClick={() => speakText(paragraph.moral_ta, { lang: 'ta-IN', speed })}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md bg-white px-2 py-1 text-[10px] font-bold text-sun-800 ring-1 ring-sun-200 hover:bg-sun-100"
                  aria-label="Listen Tamil core message"
                >
                  <Volume2 size={11} aria-hidden="true" /> தமிழ்
                </button>
              </div>
            )}
          </div>

          {savedScore !== null && (
            <div className="rounded-2xl border border-mint-200 bg-mint-50 p-4 text-center">
              <p className="text-lg font-extrabold text-mint-900">Saved! You scored {savedScore} / 5 marks!</p>
              <p className="font-tamil mt-0.5 text-xs text-mint-800">
                {savedScore === 5
                  ? 'மிகச் சிறப்பு! முழு மதிப்பெண்!'
                  : 'நன்றாக முயற்சி செய்தீர்கள்! இன்னும் ஒரு முறை படித்து 5/5 பெறுங்கள்.'}
              </p>
            </div>
          )}

          <div className="flex flex-wrap justify-between gap-2 pt-2">
            <Button variant="secondary" onClick={onBack}>
              Back to Paragraphs
            </Button>
            {savedScore !== null ? (
              onNextParagraph ? (
                <Button onClick={onNextParagraph} className="bg-mint-600 hover:bg-mint-700">
                  Next: {nextParagraph.title} <ChevronRight size={16} aria-hidden="true" />
                </Button>
              ) : (
                <Button onClick={onBack} className="bg-mint-600 hover:bg-mint-700">
                  Done · Back to list
                </Button>
              )
            ) : (
              <Button onClick={handleSave} className="bg-mint-600 hover:bg-mint-700">
                <ClipboardCheck size={16} aria-hidden="true" /> Save my score ({scoreOutOf5}/5)
              </Button>
            )}
          </div>
        </>
      )}
    </Card>
  );
}
