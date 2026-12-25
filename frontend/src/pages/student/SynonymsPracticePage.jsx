import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Headphones,
  Keyboard,
  Link2,
  RotateCcw,
  ThumbsUp,
  Volume2,
  XCircle,
} from 'lucide-react';

import {
  useCheckMatch,
  useMarkFlashcard,
  usePracticeLessons,
  useSubmitSynonymTest,
} from '../../features/practice/hooks';
import { practiceService } from '../../services/practiceService';
import { Alert, Badge, Button, Card, EmptyState, PageLoader, ProgressBar } from '../../components/ui';
import { getErrorMessage } from '../../services/apiClient';
import { VOICE_SPEEDS, getSavedVoiceSpeed, setSavedVoiceSpeed, speakText, stopSpeaking } from '../../utils/tts';
import { cn } from '../../utils/cn';

function SpeedControl({ speed, onChange }) {
  return (
    <div
      className="inline-flex items-center gap-1 rounded-xl border border-line bg-white p-1"
      role="group"
      aria-label="Voice speed"
    >
      {VOICE_SPEEDS.map((opt) => (
        <button
          key={opt.id}
          type="button"
          onClick={() => onChange(opt.id)}
          className={cn(
            'rounded-lg px-2.5 py-1 text-xs font-bold transition',
            speed === opt.id ? 'bg-brand-600 text-white' : 'text-ink-soft hover:bg-paper-deep',
          )}
        >
          {opt.label}
        </button>
      ))}
    </div>
  );
}

function unitBadgeText(lessonNumber, lessonTitle) {
  if (!lessonNumber) return null;
  return lessonTitle ? `Unit ${lessonNumber} · ${lessonTitle}` : `Unit ${lessonNumber}`;
}

export default function SynonymsPracticePage() {
  const [speed, setSpeed] = useState(() => getSavedVoiceSpeed());
  // view: { type: 'home' } | { type: 'study', lessonNumber, title, onlyWeak } | { type: 'test', lessonNumber, title, wordIds }
  const [view, setView] = useState({ type: 'home' });
  const lessonsQuery = usePracticeLessons();

  useEffect(() => () => stopSpeaking(), []);

  const handleSpeedChange = (next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  };

  if (lessonsQuery.isLoading) return <PageLoader label="Loading PDF Synonyms…" />;

  const lessons = lessonsQuery.data || [];
  const totalWords = lessons.reduce((acc, l) => acc + l.total_words, 0);
  const totalLearned = lessons.reduce((acc, l) => acc + l.learned_count, 0);
  const totalWeak = lessons.reduce((acc, l) => acc + l.need_practice_count, 0);

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          {view.type !== 'home' && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                stopSpeaking();
                setView({ type: 'home' });
              }}
              className="mt-0.5 shrink-0"
            >
              <ArrowLeft size={16} aria-hidden="true" /> Units
            </Button>
          )}
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              {view.type === 'home'
                ? 'Synonyms (PDF Units 1–6)'
                : view.type === 'study'
                  ? `Study Mode · ${view.title}`
                  : view.type === 'match'
                    ? `Match Words · ${view.title}`
                    : `Test Mode · ${view.title}`}
            </h1>
            <p className="font-tamil mt-0.5 text-xs text-ink-soft">
              {view.type === 'home'
                ? 'ஒவ்வொரு Unit-க்கும் Study, Match, Test அல்லது Spell தேர்வு செய்யுங்கள்.'
                : view.type === 'study'
                  ? 'அட்டையைத் தட்டி அர்த்தம் பார்த்து, "Got It" அல்லது "Need Practice" அழுத்துங்கள்.'
                  : view.type === 'match'
                    ? 'இடது சொல்லை அழுத்தி, வலதில் உள்ள சரியான இணைச்சொல்லைப் பொருத்துங்கள்.'
                    : 'எல்லா கேள்விகளுக்கும் பதிலளித்து Submit செய்யுங்கள்.'}
            </p>
          </div>
        </div>
        <SpeedControl speed={speed} onChange={handleSpeedChange} />
      </div>

      {totalWords === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No PDF synonyms published yet"
          description="Your teacher needs to publish vocabulary words from the PDF first."
        />
      ) : view.type === 'home' ? (
        <div className="space-y-4">
          {/* All Units summary card */}
          <Card className="border-brand-100 bg-brand-50/40 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Badge tone="brand">All Units (1–6) · PDF Synonyms</Badge>
                <p className="mt-1.5 text-lg font-extrabold text-ink">
                  {totalLearned} / {totalWords} words learned
                </p>
                {totalWeak > 0 && (
                  <p className="text-xs font-semibold text-amber-800">{totalWeak} word(s) marked Need Practice</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => setView({ type: 'study', lessonNumber: null, title: 'All Units', onlyWeak: false })}
                >
                  <BookOpen size={16} aria-hidden="true" /> Study All
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setView({ type: 'match', lessonNumber: null, title: 'All Units' })}
                >
                  <Link2 size={16} aria-hidden="true" /> Match All
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setView({ type: 'test', lessonNumber: null, title: 'All Units', wordIds: null })}
                >
                  <ClipboardList size={16} aria-hidden="true" /> Test All
                </Button>
                <Link to="/spelling?unit=all">
                  <Button variant="secondary">
                    <Keyboard size={16} aria-hidden="true" /> Spell All
                  </Button>
                </Link>
                {totalWeak > 0 && (
                  <Button
                    variant="secondary"
                    onClick={() => setView({ type: 'study', lessonNumber: null, title: 'Weak Words', onlyWeak: true })}
                  >
                    <RotateCcw size={15} aria-hidden="true" /> Weak ({totalWeak})
                  </Button>
                )}
              </div>
            </div>
            <ProgressBar
              value={totalWords ? Math.round((totalLearned / totalWords) * 100) : 0}
              tone="mint"
              className="mt-3"
              label="Overall synonyms learned"
            />
          </Card>

          {/* Unit 1–6 cards */}
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lessons.map((unit) => {
              const pct = unit.total_words ? Math.round((unit.learned_count / unit.total_words) * 100) : 0;
              return (
                <Card key={unit.lesson_number} className="flex flex-col p-4 sm:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex h-9 items-center rounded-xl bg-brand-50 px-3 text-xs font-extrabold text-brand-700">
                      Unit {unit.lesson_number}
                    </span>
                    <span className="text-xs font-semibold text-ink-muted">{unit.total_words} words</span>
                  </div>
                  <h2 className="mt-2.5 text-base font-extrabold text-ink">{unit.title}</h2>
                  <div className="mt-3 flex items-center gap-2">
                    <ProgressBar
                      value={pct}
                      tone={unit.need_practice_count > 0 ? 'sun' : 'mint'}
                      className="flex-1"
                      label={`Progress for Unit ${unit.lesson_number}`}
                    />
                    <span className="text-[11px] font-bold text-ink-muted">
                      {unit.learned_count}/{unit.total_words}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-2 gap-2 pt-1">
                    <Button
                      size="sm"
                      onClick={() =>
                        setView({
                          type: 'study',
                          lessonNumber: unit.lesson_number,
                          title: `Unit ${unit.lesson_number}: ${unit.title}`,
                          onlyWeak: false,
                        })
                      }
                    >
                      <BookOpen size={15} aria-hidden="true" /> Study
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setView({
                          type: 'match',
                          lessonNumber: unit.lesson_number,
                          title: `Unit ${unit.lesson_number}: ${unit.title}`,
                        })
                      }
                    >
                      <Link2 size={15} aria-hidden="true" /> Match
                    </Button>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() =>
                        setView({
                          type: 'test',
                          lessonNumber: unit.lesson_number,
                          title: `Unit ${unit.lesson_number}: ${unit.title}`,
                          wordIds: null,
                        })
                      }
                    >
                      <ClipboardList size={15} aria-hidden="true" /> Test
                    </Button>
                    <Link to={`/spelling?unit=${unit.lesson_number}`} className="block">
                      <Button size="sm" variant="secondary" className="w-full">
                        <Keyboard size={15} aria-hidden="true" /> Spell
                      </Button>
                    </Link>
                  </div>
                  {unit.need_practice_count > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setView({
                          type: 'study',
                          lessonNumber: unit.lesson_number,
                          title: `Unit ${unit.lesson_number} (Weak Words)`,
                          onlyWeak: true,
                        })
                      }
                      className="mt-2 text-center text-xs font-bold text-amber-700 hover:underline"
                    >
                      Revise {unit.need_practice_count} weak word(s)
                    </button>
                  )}
                </Card>
              );
            })}
          </div>
        </div>
      ) : view.type === 'study' ? (
        <StudyFlashcards
          key={`study-${view.lessonNumber ?? 'all'}-${view.onlyWeak}`}
          lessonNumber={view.lessonNumber}
          onlyWeak={view.onlyWeak}
          speed={speed}
          onStartTest={() =>
            setView({
              type: 'test',
              lessonNumber: view.lessonNumber,
              title: view.title,
              wordIds: null,
            })
          }
          onBack={() => setView({ type: 'home' })}
        />
      ) : view.type === 'match' ? (
        <ListenAndMatch key={`match-${view.lessonNumber ?? 'all'}`} lessonNumber={view.lessonNumber} speed={speed} />
      ) : (
        <SynonymsTestMode
          key={`test-${view.lessonNumber ?? 'all'}-${(view.wordIds || []).join(',')}`}
          lessonNumber={view.lessonNumber}
          initialWordIds={view.wordIds}
          speed={speed}
          onBack={() => setView({ type: 'home' })}
        />
      )}
    </div>
  );
}

function StudyFlashcards({ lessonNumber, onlyWeak, speed, onStartTest, onBack }) {
  const [words, setWords] = useState([]);
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [done, setDone] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const markMutation = useMarkFlashcard();

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await practiceService.listWords({
          lessonNumber: lessonNumber ?? undefined,
          onlyWeak,
        });
        if (cancelled) return;
        setWords(Array.isArray(data) ? data : []);
        setIndex(0);
        setFlipped(false);
        setDone(false);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lessonNumber, onlyWeak]);

  const handleMark = async (status) => {
    const card = words[index];
    if (!card) return;
    try {
      await markMutation.mutateAsync({ wordId: card.word_id, status });
      setWords((prev) => prev.map((w, i) => (i === index ? { ...w, latest_status: status } : w)));
    } catch {
      // Keep UX smooth even if network briefly blips.
    }
    if (index >= words.length - 1) {
      setDone(true);
    } else {
      setIndex((i) => i + 1);
      setFlipped(false);
    }
  };

  if (loading) return <PageLoader label="Loading flashcards…" />;
  if (error) return <Alert tone="error">{error}</Alert>;
  if (words.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title={onlyWeak ? 'No weak words left!' : 'No words in this unit yet'}
        description={
          onlyWeak ? 'You have marked every word as Got It. Try Test Mode!' : 'Choose another unit to keep learning.'
        }
        action={<Button onClick={onBack}>Back to Units</Button>}
      />
    );
  }

  if (done) {
    return (
      <Card className="mx-auto max-w-xl p-8 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-50 text-mint-700">
          <CheckCircle2 size={30} aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-2xl font-extrabold text-ink">Great job! You finished all {words.length} cards.</h2>
        <p className="font-tamil mt-1 text-sm text-ink-soft">இப்போது Test Mode மூலம் சரிபார்க்கலாம்.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={onStartTest}>
            <ClipboardList size={18} aria-hidden="true" /> Start Test Mode
          </Button>
          <Button
            size="lg"
            variant="secondary"
            onClick={() => {
              setIndex(0);
              setFlipped(false);
              setDone(false);
            }}
          >
            <RotateCcw size={16} aria-hidden="true" /> Study Again
          </Button>
        </div>
      </Card>
    );
  }

  const card = words[index];
  const unitLabel = unitBadgeText(card.lesson_number, card.lesson_title);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex items-center justify-between gap-2 text-xs font-bold text-ink-muted">
        <span>
          Card {index + 1} of {words.length}
        </span>
        <div className="flex items-center gap-2">
          {card.latest_status === 'got_it' && <Badge tone="mint">Got It</Badge>}
          {card.latest_status === 'need_practice' && <Badge tone="sun">Need Practice</Badge>}
          <Badge tone="neutral">{card.difficulty}</Badge>
        </div>
      </div>

      <ProgressBar value={Math.round(((index + 1) / words.length) * 100)} tone="brand" label="Flashcard progress" />

      {/* Interactive Flip Card */}
      <Card
        className={cn(
          'min-h-[270px] cursor-pointer p-6 transition sm:p-8',
          flipped ? 'border-brand-300 bg-brand-50/30' : 'border-line bg-white hover:border-brand-200',
        )}
        onClick={() => setFlipped((f) => !f)}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setFlipped((f) => !f);
          }
        }}
        aria-label={flipped ? 'Flashcard back showing meaning' : 'Tap to flip flashcard and see meaning'}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {unitLabel ? <Badge tone="brand">{unitLabel}</Badge> : <span />}
          <span className="text-xs font-bold text-ink-muted">{flipped ? 'Back · Meaning' : 'Front · Word'}</span>
        </div>

        <div className="mt-5 text-center">
          <h2 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{card.word}</h2>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            <Button
              size="sm"
              onClick={(e) => {
                e.stopPropagation();
                speakText(card.word, { speed });
              }}
            >
              <Volume2 size={16} aria-hidden="true" /> Listen
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={(e) => {
                e.stopPropagation();
                speakText(card.word, { slow: true });
              }}
            >
              <Headphones size={15} aria-hidden="true" /> Very Slow
            </Button>
          </div>
        </div>

        {!flipped ? (
          <div className="mt-8 rounded-2xl border border-dashed border-brand-200 bg-paper px-4 py-4 text-center">
            <p className="text-sm font-bold text-brand-700">Tap card to see meaning &amp; synonyms</p>
            <p className="font-tamil mt-0.5 text-xs text-ink-soft">அர்த்தம் மற்றும் இணைச்சொல் பார்க்க அழுத்தவும்</p>
          </div>
        ) : (
          <div className="mt-6 space-y-2.5 rounded-2xl bg-white p-4 text-left text-sm shadow-sm sm:text-base">
            <p className="text-ink">
              <strong className="text-ink-soft">Meaning:</strong> {card.meaning_en}
            </p>
            {card.meaning_ta && (
              <p className="font-tamil font-semibold text-brand-800">
                <strong>தமிழ்:</strong> {card.meaning_ta}
              </p>
            )}
            {card.synonyms?.length > 0 && (
              <p className="text-ink">
                <strong className="text-ink-soft">Synonyms:</strong>{' '}
                <span className="font-extrabold text-mint-800">{card.synonyms.join(', ')}</span>
              </p>
            )}
            {card.example_sentence && (
              <div className="flex items-start justify-between gap-2 pt-1 text-sm text-ink-soft">
                <p>
                  <strong>Example:</strong> {card.example_sentence}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakText(card.example_sentence, { speed });
                  }}
                  className="shrink-0 rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                  aria-label="Hear example sentence"
                >
                  <Volume2 size={16} />
                </button>
              </div>
            )}
          </div>
        )}
      </Card>

      {/* Action buttons */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button
            variant="secondary"
            disabled={index === 0}
            onClick={() => {
              setIndex((i) => Math.max(0, i - 1));
              setFlipped(false);
            }}
          >
            <ChevronLeft size={16} aria-hidden="true" /> Previous
          </Button>
          <Button
            variant="secondary"
            disabled={index >= words.length - 1}
            onClick={() => {
              setIndex((i) => Math.min(words.length - 1, i + 1));
              setFlipped(false);
            }}
          >
            Next <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => handleMark('need_practice')}
            disabled={markMutation.isPending}
            className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
          >
            <RotateCcw size={15} aria-hidden="true" /> Need Practice
          </Button>
          <Button
            onClick={() => handleMark('got_it')}
            disabled={markMutation.isPending}
            className="bg-mint-600 hover:bg-mint-700"
          >
            <ThumbsUp size={15} aria-hidden="true" /> Got It
          </Button>
        </div>
      </div>
    </div>
  );
}

function SynonymsTestMode({ lessonNumber, initialWordIds, speed, onBack }) {
  const [selectedCount, setSelectedCount] = useState(10);
  const [testData, setTestData] = useState(null);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({}); // word_id -> selected option
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const submitMutation = useSubmitSynonymTest();
  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  const startTest = useCallback(
    async ({ count, wordIds } = {}) => {
      setLoading(true);
      setError('');
      setResult(null);
      setAnswers({});
      setIdx(0);
      try {
        const data = await practiceService.buildSynonymTest({
          lessonNumber: wordIds ? undefined : (lessonNumber ?? undefined),
          count: count ?? selectedCount,
          wordIds: wordIds ?? undefined,
        });
        setTestData(data);
        if (data.questions[0]) speakText(data.questions[0].speech_text, { speed: speedRef.current });
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [lessonNumber, selectedCount],
  );

  useEffect(() => {
    if (initialWordIds && initialWordIds.length > 0) {
      let cancelled = false;
      (async () => {
        setLoading(true);
        try {
          const data = await practiceService.buildSynonymTest({ count: 0, wordIds: initialWordIds });
          if (cancelled) return;
          setTestData(data);
        } catch (err) {
          if (!cancelled) setError(getErrorMessage(err));
        } finally {
          if (!cancelled) setLoading(false);
        }
      })();
      return () => {
        cancelled = true;
      };
    }
    return () => {};
  }, [initialWordIds]);

  const handleSubmit = async () => {
    if (!testData) return;
    setError('');
    try {
      const payload = testData.questions.map((q) => ({
        word_id: q.word_id,
        mode: q.mode,
        selected_answer: answers[q.word_id] || '',
      }));
      const res = await submitMutation.mutateAsync(payload);
      setResult(res);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <PageLoader label="Preparing your test…" />;

  // Result screen
  if (result) {
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Card className="p-6 text-center">
          <Badge tone={result.percentage >= 70 ? 'mint' : 'sun'}>Test Result</Badge>
          <h2 className="mt-3 text-3xl font-extrabold text-ink">
            {result.score} / {result.total} ({Math.round(result.percentage)}%)
          </h2>
          <p className="font-tamil mt-1 text-sm text-ink-soft">
            {result.percentage >= 80
              ? 'மிகச் சிறப்பு! நன்றாக செய்தீர்கள்.'
              : result.percentage >= 50
                ? 'நல்ல முயற்சி! தவறான சொற்களை மீண்டும் பயிற்சி செய்யுங்கள்.'
                : 'பரவாயில்லை! Study Mode பார்த்து மீண்டும் முயற்சி செய்யுங்கள்.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {result.wrong_word_ids.length > 0 && (
              <Button onClick={() => startTest({ count: 0, wordIds: result.wrong_word_ids })}>
                <RotateCcw size={16} aria-hidden="true" /> Retry wrong words ({result.wrong_word_ids.length})
              </Button>
            )}
            <Button variant="secondary" onClick={() => startTest({ count: selectedCount })}>
              New Test
            </Button>
            <Button variant="secondary" onClick={onBack}>
              Back to Units
            </Button>
          </div>
        </Card>

        <div className="space-y-3">
          {result.results.map((r, i) => (
            <Card
              key={`${r.word_id}-${i}`}
              className={cn('p-4', r.is_correct ? 'border-mint-200 bg-mint-50/60' : 'border-rose-200 bg-rose-50/60')}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  {r.is_correct ? (
                    <CheckCircle2 size={18} className="text-mint-700" aria-hidden="true" />
                  ) : (
                    <XCircle size={18} className="text-rose-700" aria-hidden="true" />
                  )}
                  <span className="text-base font-extrabold text-ink">{r.word}</span>
                  {r.lesson_number && <Badge tone="brand">{unitBadgeText(r.lesson_number, r.lesson_title)}</Badge>}
                  <button
                    type="button"
                    onClick={() => speakText(r.word, { speed })}
                    className="rounded p-1 text-brand-700 hover:bg-white"
                    aria-label={`Listen to ${r.word}`}
                  >
                    <Volume2 size={15} />
                  </button>
                </div>
                <span className="text-xs font-bold text-ink-muted">{r.mode === 'choose' ? 'Synonym' : 'Meaning'}</span>
              </div>
              <p className="mt-1.5 text-sm text-ink">
                <strong>Correct answer:</strong> {r.correct_answer}
                {!r.is_correct && (
                  <span className="ml-2 text-rose-700">(You picked: {r.selected_answer || 'Skipped'})</span>
                )}
              </p>
              {!r.is_correct && r.selected_option_note && (
                <p className="mt-1 text-xs font-semibold text-rose-800">{r.selected_option_note}</p>
              )}
              <div className="mt-1.5 grid gap-1 text-xs text-ink-soft sm:grid-cols-2">
                <p>
                  <strong>Meaning:</strong> {r.meaning_en}
                </p>
                {r.meaning_ta && (
                  <p className="font-tamil text-brand-800">
                    <strong>தமிழ்:</strong> {r.meaning_ta}
                  </p>
                )}
              </div>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  // Test setup screen
  if (!testData) {
    return (
      <Card className="mx-auto max-w-xl p-6 text-center sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <ClipboardList size={24} aria-hidden="true" />
        </div>
        <h2 className="mt-3 text-xl font-extrabold text-ink">Choose how many questions</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Answers stay hidden until you submit. Mix of synonym and meaning MCQs from the PDF only.
        </p>
        {error && (
          <Alert tone="error" className="mt-4 text-left">
            {error}
          </Alert>
        )}
        <div className="mt-5 grid grid-cols-3 gap-2">
          {[
            { value: 5, label: '5 Questions' },
            { value: 10, label: '10 Questions' },
            { value: 0, label: 'All Words' },
          ].map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setSelectedCount(opt.value)}
              className={cn(
                'rounded-xl border-2 px-3 py-3 text-sm font-extrabold transition',
                selectedCount === opt.value
                  ? 'border-brand-500 bg-brand-50 text-brand-900'
                  : 'border-line bg-white text-ink hover:border-brand-200',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
        <Button size="lg" className="mt-6 w-full" onClick={() => startTest({ count: selectedCount })}>
          Start Test
        </Button>
      </Card>
    );
  }

  const q = testData.questions[idx];
  const total = testData.questions.length;
  const answeredCount = testData.questions.filter((item) => Boolean(answers[item.word_id])).length;
  const unitLabel = unitBadgeText(q.lesson_number, q.lesson_title);

  return (
    <Card className="mx-auto max-w-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="neutral">
            Question {idx + 1} / {total}
          </Badge>
          {unitLabel && <Badge tone="brand">{unitLabel}</Badge>}
        </div>
        <span className="text-xs font-bold text-ink-muted">
          {answeredCount}/{total} answered
        </span>
      </div>

      <ProgressBar value={Math.round(((idx + 1) / total) * 100)} tone="brand" className="mt-3" label="Test progress" />

      <p className="mt-4 text-xs font-bold text-ink-muted">
        {q.mode === 'choose' ? 'Choose the correct synonym:' : 'Choose the correct meaning:'}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h2 className="text-3xl font-extrabold tracking-tight text-brand-700 sm:text-4xl">{q.speech_text}</h2>
        <Button size="sm" onClick={() => speakText(q.speech_text, { speed })}>
          <Volume2 size={16} aria-hidden="true" /> Listen
        </Button>
        <Button size="sm" variant="secondary" onClick={() => speakText(q.speech_text, { slow: true })}>
          Very Slow
        </Button>
      </div>

      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {q.options.map((opt, i) => {
          const letter = ['A', 'B', 'C', 'D'][i];
          const picked = answers[q.word_id] === opt;
          return (
            <div
              key={opt}
              className={cn(
                'flex items-center gap-2 rounded-xl border-2 px-3 py-3 transition',
                picked ? 'border-brand-500 bg-brand-50 text-brand-900' : 'border-line bg-white hover:border-brand-300',
              )}
            >
              <button
                type="button"
                onClick={() => setAnswers((prev) => ({ ...prev, [q.word_id]: opt }))}
                className="flex flex-1 items-center gap-3 text-left text-sm font-bold sm:text-base"
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold',
                    picked ? 'bg-brand-600 text-white' : 'bg-paper-deep text-ink-soft',
                  )}
                >
                  {letter}
                </span>
                <span className="flex-1">{opt}</span>
              </button>
              <button
                type="button"
                onClick={() => speakText(opt, { speed })}
                className="shrink-0 rounded-lg p-1.5 text-ink-muted hover:bg-paper-deep hover:text-brand-700"
                aria-label={`Hear option ${opt}`}
              >
                <Volume2 size={16} />
              </button>
            </div>
          );
        })}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <Button
          variant="secondary"
          disabled={idx === 0}
          onClick={() => {
            const nextIdx = Math.max(0, idx - 1);
            setIdx(nextIdx);
            speakText(testData.questions[nextIdx].speech_text, { speed });
          }}
        >
          <ChevronLeft size={16} aria-hidden="true" /> Previous
        </Button>

        {idx < total - 1 ? (
          <Button
            onClick={() => {
              const nextIdx = Math.min(total - 1, idx + 1);
              setIdx(nextIdx);
              speakText(testData.questions[nextIdx].speech_text, { speed });
            }}
          >
            Next <ChevronRight size={16} aria-hidden="true" />
          </Button>
        ) : (
          <Button onClick={handleSubmit} loading={submitMutation.isPending} className="bg-mint-600 hover:bg-mint-700">
            Submit Test
          </Button>
        )}
      </div>
    </Card>
  );
}

function ListenAndMatch({ lessonNumber, speed }) {
  const [round, setRound] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeWordId, setActiveWordId] = useState(null);
  const [matches, setMatches] = useState({});
  const [result, setResult] = useState(null);
  const checkMutation = useCheckMatch();

  const loadRound = useCallback(async () => {
    setLoading(true);
    setError('');
    setActiveWordId(null);
    setMatches({});
    setResult(null);
    try {
      const data = await practiceService.getMatchRound({ lessonNumber: lessonNumber ?? undefined });
      setRound(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [lessonNumber]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await practiceService.getMatchRound({ lessonNumber: lessonNumber ?? undefined });
        if (cancelled) return;
        setError('');
        setActiveWordId(null);
        setMatches({});
        setResult(null);
        setRound(data);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lessonNumber]);

  const handleSelectWord = (item) => {
    speakText(item.word, { speed });
    if (result) return;
    setActiveWordId(item.id);
  };

  const handleSelectSynonym = (synonym) => {
    if (result || !activeWordId) return;
    speakText(synonym, { speed });
    setMatches((prev) => {
      const updated = { ...prev };
      Object.keys(updated).forEach((wId) => {
        if (updated[wId] === synonym) delete updated[wId];
      });
      updated[activeWordId] = synonym;
      return updated;
    });
    setActiveWordId(null);
  };

  const handleCheck = async () => {
    if (!round) return;
    setError('');
    try {
      const pairs = round.words.map((w) => ({ word_id: w.id, synonym: matches[w.id] }));
      const res = await checkMutation.mutateAsync(pairs);
      setResult(res);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <PageLoader label="Preparing 4 words to match…" />;
  if (error && !round) return <Alert tone="error">{error}</Alert>;
  if (!round) return null;

  const matchedCount = Object.keys(matches).length;
  const usedSynonyms = new Set(Object.values(matches));

  return (
    <Card className="mx-auto max-w-3xl p-5 sm:p-6">
      <p className="text-sm font-extrabold text-ink">
        1. Tap a word on the left → 2. Tap its synonym on the right
        <span className="font-tamil ml-2 text-xs font-medium text-ink-soft">· இடது சொல்லை அழுத்தி வலதில் பொருத்துக</span>
      </p>

      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}

      {!result ? (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <div className="space-y-2.5">
              {round.words.map((item) => {
                const selected = activeWordId === item.id;
                const paired = matches[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectWord(item)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-3 text-left text-base font-bold transition',
                      selected
                        ? 'border-brand-500 bg-brand-50 text-brand-900'
                        : paired
                          ? 'border-mint-300 bg-mint-50/60 text-ink'
                          : 'border-line bg-white text-ink hover:border-brand-300',
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Volume2 size={17} className="shrink-0 text-brand-600" aria-hidden="true" />
                      <span>{item.word}</span>
                      {item.lesson_number && (
                        <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700">
                          U{item.lesson_number}
                        </span>
                      )}
                    </span>
                    {paired && <span className="truncate text-xs font-semibold text-mint-800">→ {paired}</span>}
                  </button>
                );
              })}
            </div>
            <div className="space-y-2.5">
              {round.synonyms.map((item) => {
                const isUsed = usedSynonyms.has(item.synonym);
                return (
                  <div
                    key={item.synonym}
                    className={cn(
                      'flex items-center gap-2 rounded-xl border-2 px-3 py-2.5 transition',
                      activeWordId
                        ? 'border-line bg-white hover:border-brand-400 hover:bg-brand-50'
                        : 'border-line bg-paper',
                      isUsed && 'border-mint-300 bg-mint-50/60',
                    )}
                  >
                    <button
                      type="button"
                      disabled={!activeWordId}
                      onClick={() => handleSelectSynonym(item.synonym)}
                      className="flex-1 text-left text-base font-semibold text-ink disabled:text-ink-soft"
                    >
                      {item.synonym}
                    </button>
                    <button
                      type="button"
                      onClick={() => speakText(item.synonym, { speed })}
                      className="shrink-0 rounded-lg p-1.5 text-ink-muted hover:bg-paper-deep hover:text-brand-700"
                      aria-label={`Hear synonym ${item.synonym}`}
                    >
                      <Volume2 size={15} />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <Button size="lg" disabled={matchedCount < 4} loading={checkMutation.isPending} onClick={handleCheck}>
              Check matches ({matchedCount}/4)
            </Button>
            <Button size="lg" variant="secondary" onClick={loadRound}>
              <RotateCcw size={16} aria-hidden="true" /> New words
            </Button>
          </div>
        </>
      ) : (
        <div className="mt-4 space-y-3">
          <div className="flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50 px-4 py-2.5">
            <span className="text-base font-extrabold text-brand-900">
              Score: {result.score} / {result.total}
            </span>
            <Button size="sm" onClick={loadRound}>
              Next 4 words
            </Button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {result.results.map((r) => (
              <div
                key={r.word_id}
                className={cn(
                  'rounded-xl border p-3',
                  r.is_correct ? 'border-mint-200 bg-mint-50' : 'border-rose-200 bg-rose-50',
                )}
              >
                <div className="flex items-center justify-between gap-2 text-sm font-extrabold text-ink">
                  <span className="flex items-center gap-1.5">
                    {r.is_correct ? (
                      <CheckCircle2 size={16} className="text-mint-700" aria-hidden="true" />
                    ) : (
                      <XCircle size={16} className="text-rose-700" aria-hidden="true" />
                    )}
                    {r.word} → {r.correct_synonym}
                  </span>
                  <button
                    type="button"
                    onClick={() => speakText(r.word, { speed })}
                    className="rounded p-1 text-brand-700 hover:bg-white"
                    aria-label={`Listen to ${r.word}`}
                  >
                    <Volume2 size={14} />
                  </button>
                </div>
                {r.lesson_number && (
                  <p className="mt-0.5 text-[11px] font-bold text-brand-700">
                    {unitBadgeText(r.lesson_number, r.lesson_title)}
                  </p>
                )}
                {r.meaning_ta && <p className="font-tamil mt-1 text-xs text-ink-soft">{r.meaning_ta}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
