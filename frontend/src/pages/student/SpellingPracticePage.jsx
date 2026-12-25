import { useCallback, useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  Headphones,
  Keyboard,
  Lightbulb,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';

import { useCheckSpelling, usePracticeLessons, usePracticeSummary } from '../../features/practice/hooks';
import { practiceService } from '../../services/practiceService';
import { Alert, Badge, Button, Card, EmptyState, Input, PageLoader } from '../../components/ui';
import { getErrorMessage } from '../../services/apiClient';
import { VOICE_SPEEDS, getSavedVoiceSpeed, setSavedVoiceSpeed, speakText, stopSpeaking } from '../../utils/tts';
import { cn } from '../../utils/cn';

function parseUnitParam(raw) {
  if (!raw) return null; // show unit cards
  if (raw === 'all') return { lessonNumber: null, onlyWrong: false, title: 'All Units (1–6)' };
  if (raw === 'wrong') return { lessonNumber: null, onlyWrong: true, title: 'Wrong Words' };
  const num = Number(raw);
  if (Number.isInteger(num) && num >= 1 && num <= 6) {
    return { lessonNumber: num, onlyWrong: false, title: `Unit ${num}` };
  }
  return null;
}

export default function SpellingPracticePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [speed, setSpeed] = useState(() => getSavedVoiceSpeed());
  const [session, setSession] = useState(() => parseUnitParam(searchParams.get('unit')));

  const lessonsQuery = usePracticeLessons();
  const summaryQuery = usePracticeSummary();

  useEffect(() => () => stopSpeaking(), []);

  const handleSpeedChange = (next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  };

  const openSession = (next) => {
    setSession(next);
    if (next.onlyWrong) setSearchParams({ unit: 'wrong' }, { replace: true });
    else if (next.lessonNumber) setSearchParams({ unit: String(next.lessonNumber) }, { replace: true });
    else setSearchParams({ unit: 'all' }, { replace: true });
  };

  const goHome = () => {
    stopSpeaking();
    setSession(null);
    setSearchParams({}, { replace: true });
  };

  if (lessonsQuery.isLoading || summaryQuery.isLoading) return <PageLoader label="Loading Listen & Spell…" />;

  const lessons = lessonsQuery.data || [];
  const totalWords = summaryQuery.data?.published_words_count ?? 0;

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Compact header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          {session && (
            <Button size="sm" variant="secondary" onClick={goHome} className="mt-0.5 shrink-0">
              <ArrowLeft size={16} aria-hidden="true" /> Units
            </Button>
          )}
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              {session ? `Listen & Spell · ${session.title}` : 'Listen & Spell (PDF Units 1–6)'}
            </h1>
            <p className="font-tamil mt-0.5 text-xs text-ink-soft">
              {session
                ? 'சொல்லைக் கேட்டு சரியான எழுத்துக்கூட்டலை (Capital/small letter) தட்டச்சு செய்யுங்கள்.'
                : 'Unit தேர்வு செய்து சொல்லைக் கேட்டு சரியாக தட்டச்சு செய்யுங்கள்.'}
            </p>
          </div>
        </div>
        <div
          className="inline-flex items-center gap-1 rounded-xl border border-line bg-white p-1"
          role="group"
          aria-label="Voice speed"
        >
          {VOICE_SPEEDS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => handleSpeedChange(opt.id)}
              className={cn(
                'rounded-lg px-2.5 py-1 text-xs font-bold transition',
                speed === opt.id ? 'bg-brand-600 text-white' : 'text-ink-soft hover:bg-paper-deep',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {totalWords === 0 ? (
        <EmptyState
          icon={Headphones}
          title="No vocabulary words yet"
          description="Your teacher needs to publish PDF vocabulary words before Listen & Spell can start."
        />
      ) : !session ? (
        <div className="space-y-4">
          <Card className="border-brand-100 bg-brand-50/40 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <Badge tone="brand">Case-sensitive spelling · PDF words only</Badge>
                <p className="mt-1.5 text-lg font-extrabold text-ink">{totalWords} published words ready</p>
                <p className="text-xs text-ink-soft">
                  Accuracy:{' '}
                  {summaryQuery.data?.spelling_accuracy_percent !== null &&
                  summaryQuery.data?.spelling_accuracy_percent !== undefined
                    ? `${summaryQuery.data.spelling_accuracy_percent}% (${summaryQuery.data.spelling_correct}/${summaryQuery.data.spelling_attempts})`
                    : 'Not started yet'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => openSession({ lessonNumber: null, onlyWrong: false, title: 'All Units (1–6)' })}>
                  <Keyboard size={16} aria-hidden="true" /> Spell All Units
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => openSession({ lessonNumber: null, onlyWrong: true, title: 'Wrong Words' })}
                >
                  <RotateCcw size={15} aria-hidden="true" /> Retry wrong words
                </Button>
              </div>
            </div>
          </Card>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lessons.map((unit) => (
              <Card key={unit.lesson_number} className="flex flex-col justify-between p-4 sm:p-5">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="inline-flex h-9 items-center rounded-xl bg-sun-50 px-3 text-xs font-extrabold text-sun-800">
                      Unit {unit.lesson_number}
                    </span>
                    <span className="text-xs font-semibold text-ink-muted">{unit.total_words} words</span>
                  </div>
                  <h2 className="mt-2.5 text-base font-extrabold text-ink">{unit.title}</h2>
                </div>
                <Button
                  size="sm"
                  className="mt-4 w-full"
                  onClick={() =>
                    openSession({
                      lessonNumber: unit.lesson_number,
                      onlyWrong: false,
                      title: `Unit ${unit.lesson_number}: ${unit.title}`,
                    })
                  }
                >
                  <Keyboard size={15} aria-hidden="true" /> Start Spelling
                </Button>
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <SpellingRunner
          key={`${session.lessonNumber ?? 'all'}-${session.onlyWrong}`}
          lessonNumber={session.lessonNumber}
          onlyWrong={session.onlyWrong}
          speed={speed}
          onBack={goHome}
        />
      )}
    </div>
  );
}

function SpellingRunner({ lessonNumber, onlyWrong, speed, onBack }) {
  const [current, setCurrent] = useState(null);
  const [answer, setAnswer] = useState('');
  const [attemptsOnWord, setAttemptsOnWord] = useState(0);
  const [showFirstLetter, setShowFirstLetter] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const checkMutation = useCheckSpelling();
  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  const loadNext = useCallback(
    async (excludeId) => {
      setLoading(true);
      setError('');
      setAnswer('');
      setAttemptsOnWord(0);
      setShowFirstLetter(false);
      setResult(null);
      try {
        const data = await practiceService.getSpellingNext({
          lessonNumber: onlyWrong ? undefined : (lessonNumber ?? undefined),
          onlyWrong,
          excludeId,
        });
        setCurrent(data);
        speakText(data.speech_text, { speed: speedRef.current });
      } catch (err) {
        setCurrent(null);
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [lessonNumber, onlyWrong],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await practiceService.getSpellingNext({
          lessonNumber: onlyWrong ? undefined : (lessonNumber ?? undefined),
          onlyWrong,
        });
        if (cancelled) return;
        setError('');
        setAnswer('');
        setAttemptsOnWord(0);
        setShowFirstLetter(false);
        setResult(null);
        setCurrent(data);
        speakText(data.speech_text, { speed: speedRef.current });
      } catch (err) {
        if (cancelled) return;
        setCurrent(null);
        setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lessonNumber, onlyWrong]);

  const handleCheck = async (e) => {
    e.preventDefault();
    if (!current) return;
    setError('');
    try {
      const res = await checkMutation.mutateAsync({
        word_id: current.word_id,
        answer,
        reveal: false,
      });
      setResult(res);
      setAttemptsOnWord((n) => n + 1);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleReveal = async () => {
    if (!current) return;
    setError('');
    try {
      const res = await checkMutation.mutateAsync({
        word_id: current.word_id,
        answer,
        reveal: true,
      });
      setResult(res);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <PageLoader label="Getting a word ready…" />;
  if (error && !current) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title={onlyWrong ? 'No wrong words to retry!' : 'Could not load word'}
        description={error}
        action={<Button onClick={onBack}>Back to Units</Button>}
      />
    );
  }
  if (!current) return null;

  const revealed = Boolean(result?.expected_word);

  return (
    <Card className="mx-auto max-w-xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          {current.lesson_number && (
            <Badge tone="brand">
              Unit {current.lesson_number}
              {current.lesson_title ? ` · ${current.lesson_title}` : ''}
            </Badge>
          )}
          <Badge tone="brand">Case-sensitive</Badge>
          {current.letter_count > 0 && <Badge tone="sun">{current.letter_count} letters</Badge>}
        </div>
        <Badge tone="neutral">{current.difficulty}</Badge>
      </div>

      {current.hint_meaning_ta && (
        <p className="font-tamil mt-3 rounded-xl bg-paper px-3 py-2 text-sm font-semibold text-brand-800">
          தமிழ் பொருள்: {current.hint_meaning_ta}
        </p>
      )}

      {current.masked_sentence && (
        <p className="mt-2 text-xs text-ink-soft">
          <strong>Sentence:</strong> {current.masked_sentence}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="md" onClick={() => speakText(current.speech_text, { speed })}>
          <Volume2 size={18} aria-hidden="true" /> Play word
        </Button>
        <Button size="md" variant="secondary" onClick={() => speakText(current.speech_text, { slow: true })}>
          <Headphones size={16} aria-hidden="true" /> Very Slow
        </Button>
        {current.speech_sentence && (
          <Button size="md" variant="secondary" onClick={() => speakText(current.speech_sentence, { speed })}>
            Hear sentence
          </Button>
        )}
        {current.first_letter && !revealed && (
          <Button size="md" variant="secondary" onClick={() => setShowFirstLetter(true)}>
            <Lightbulb size={16} aria-hidden="true" /> First letter
          </Button>
        )}
      </div>

      {showFirstLetter && current.first_letter && !revealed && (
        <p className="mt-2.5 text-sm font-bold text-amber-800">
          Hint: Starts with <code className="rounded bg-amber-100 px-1.5 py-0.5">{current.first_letter}</code>
        </p>
      )}

      <form onSubmit={handleCheck} className="mt-4 space-y-3">
        <label htmlFor="spelling-input" className="block text-sm font-bold text-ink">
          Type the spelling:
        </label>
        <Input
          id="spelling-input"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Type exact spelling here…"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          disabled={revealed}
          className="py-3 text-lg font-bold tracking-wide"
        />
        {error && <Alert tone="error">{error}</Alert>}

        {!revealed && (
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" loading={checkMutation.isPending}>
              Check spelling
            </Button>
            {attemptsOnWord >= 1 && (
              <Button type="button" size="lg" variant="secondary" onClick={handleReveal}>
                <Eye size={16} aria-hidden="true" /> Show answer
              </Button>
            )}
          </div>
        )}
      </form>

      {result && (
        <div
          className={cn(
            'mt-4 rounded-2xl border p-4',
            result.is_correct
              ? 'border-mint-200 bg-mint-50'
              : result.case_mismatch_only
                ? 'border-amber-200 bg-amber-50'
                : 'border-rose-200 bg-rose-50',
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-extrabold text-ink sm:text-base">
              {result.is_correct ? (
                <CheckCircle2 size={20} className="text-mint-700" aria-hidden="true" />
              ) : (
                <XCircle
                  size={20}
                  className={result.case_mismatch_only ? 'text-amber-700' : 'text-rose-700'}
                  aria-hidden="true"
                />
              )}
              <span>{result.message}</span>
            </div>
            {revealed && (
              <Button size="sm" onClick={() => loadNext(current.word_id)}>
                Next word
              </Button>
            )}
          </div>

          {revealed && (
            <div className="mt-2.5 space-y-1 text-sm text-ink">
              <p className="text-lg font-extrabold text-brand-800">{result.expected_word}</p>
              {result.meaning_en && (
                <p>
                  <strong>Meaning:</strong> {result.meaning_en}
                </p>
              )}
              {result.meaning_ta && (
                <p className="font-tamil">
                  <strong>தமிழ்:</strong> {result.meaning_ta}
                </p>
              )}
              {result.synonyms?.length > 0 && (
                <p>
                  <strong>Synonyms:</strong> {result.synonyms.join(', ')}
                </p>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
