import { useCallback, useEffect, useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Headphones,
  Lightbulb,
  Link2,
  RotateCcw,
  Volume2,
  XCircle,
} from 'lucide-react';

import { useCheckMatch, useCheckSynonym, usePracticeSummary } from '../../features/practice/hooks';
import { practiceService } from '../../services/practiceService';
import { Alert, Badge, Button, Card, EmptyState, PageLoader } from '../../components/ui';
import { getErrorMessage } from '../../services/apiClient';
import { VOICE_SPEEDS, getSavedVoiceSpeed, setSavedVoiceSpeed, speakText, stopSpeaking } from '../../utils/tts';
import { cn } from '../../utils/cn';

const MODES = [
  { id: 'learn', label: 'Learn Words', ta: 'முதலில் கற்கவும்', icon: BookOpen },
  { id: 'choose', label: 'Synonym Quiz', ta: 'இணைச்சொல் தேர்வு', icon: Headphones },
  { id: 'match', label: 'Match Words', ta: 'பொருத்துக', icon: Link2 },
  { id: 'meaning', label: 'Meaning Quiz', ta: 'பொருள் தேர்வு', icon: Volume2 },
];

const LEVELS = [
  { id: 'easy', label: 'Easy' },
  { id: 'medium', label: 'Medium' },
  { id: 'hard', label: 'Hard' },
  { id: '', label: 'All' },
];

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

export default function SynonymsPracticePage() {
  const [mode, setMode] = useState('learn');
  const [difficulty, setDifficulty] = useState('easy');
  const [speed, setSpeed] = useState(() => getSavedVoiceSpeed());
  const summaryQuery = usePracticeSummary();

  useEffect(() => () => stopSpeaking(), []);

  const handleSpeedChange = (next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  };

  if (summaryQuery.isLoading) return <PageLoader label="Loading Synonyms Practice…" />;

  const summary = summaryQuery.data;

  return (
    <div className="space-y-4 animate-fade-up">
      {/* Compact Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">Synonyms Practice</h1>
          <p className="font-tamil mt-0.5 text-xs text-ink-soft">முதலில் சொற்களைக் கற்று, பிறகு பயிற்சி செய்யுங்கள்.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-xl border border-line bg-white p-1"
            role="group"
            aria-label="Difficulty level"
          >
            {LEVELS.map((lvl) => (
              <button
                key={lvl.label}
                type="button"
                onClick={() => setDifficulty(lvl.id)}
                className={cn(
                  'rounded-lg px-3 py-1 text-xs font-bold transition',
                  difficulty === lvl.id ? 'bg-ink text-white' : 'text-ink-soft hover:bg-paper-deep',
                )}
              >
                {lvl.label}
              </button>
            ))}
          </div>
          <SpeedControl speed={speed} onChange={handleSpeedChange} />
        </div>
      </div>

      {/* Compact 4-tab bar */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="tablist" aria-label="Synonym practice activities">
        {MODES.map((m) => {
          const Icon = m.icon;
          const active = mode === m.id;
          return (
            <button
              key={m.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setMode(m.id)}
              className={cn(
                'flex items-center gap-2.5 rounded-xl border px-3 py-2.5 text-left transition',
                active
                  ? 'border-brand-400 bg-brand-50 text-brand-900 shadow-sm'
                  : 'border-line bg-white text-ink hover:border-brand-200',
              )}
            >
              <span
                className={cn(
                  'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                  active ? 'bg-brand-600 text-white' : 'bg-paper-deep text-brand-700',
                )}
              >
                <Icon size={16} aria-hidden="true" />
              </span>
              <span className="min-w-0">
                <span className="block truncate text-sm font-extrabold">{m.label}</span>
                <span className="font-tamil block truncate text-[10px] text-ink-soft">{m.ta}</span>
              </span>
            </button>
          );
        })}
      </div>

      {!summary?.can_practice_synonyms ? (
        <EmptyState
          icon={Headphones}
          title="Synonyms Practice is not ready yet"
          description="Your teacher needs to publish at least 4 vocabulary words before practice can begin."
        />
      ) : mode === 'learn' ? (
        <LearnFlashcards
          key={`learn-${difficulty}`}
          difficulty={difficulty || undefined}
          speed={speed}
          onStartQuiz={() => setMode('choose')}
        />
      ) : mode === 'match' ? (
        <ListenAndMatch key={`match-${difficulty}`} difficulty={difficulty || undefined} speed={speed} />
      ) : (
        <ListenMcq key={`${mode}-${difficulty}`} mode={mode} difficulty={difficulty || undefined} speed={speed} />
      )}
    </div>
  );
}

function LearnFlashcards({ difficulty, speed, onStartQuiz }) {
  const [words, setWords] = useState([]);
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await practiceService.listWords({ difficulty });
        if (cancelled) return;
        setWords(Array.isArray(data) ? data : []);
        setIndex(0);
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [difficulty]);

  if (loading) return <PageLoader label="Loading flashcards…" />;
  if (error) return <Alert tone="error">{error}</Alert>;
  if (words.length === 0) {
    return (
      <EmptyState
        icon={BookOpen}
        title="No words at this level yet"
        description="Try switching to Easy or All levels above."
      />
    );
  }

  const card = words[index];

  return (
    <Card className="mx-auto max-w-2xl p-5 sm:p-6">
      <div className="flex items-center justify-between gap-2">
        <Badge tone="brand">
          Word {index + 1} of {words.length}
        </Badge>
        <Badge tone="neutral">{card.difficulty}</Badge>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <h2 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{card.word}</h2>
        <Button size="sm" onClick={() => speakText(card.word, { speed })}>
          <Volume2 size={16} aria-hidden="true" /> Listen
        </Button>
        <Button size="sm" variant="secondary" onClick={() => speakText(card.word, { slow: true })}>
          Very Slow
        </Button>
      </div>

      <div className="mt-4 space-y-2.5 rounded-2xl bg-paper p-4 text-sm sm:text-base">
        <p className="text-ink">
          <strong className="text-ink-soft">Meaning:</strong> {card.meaning_en}
        </p>
        {card.meaning_ta && (
          <p className="font-tamil text-brand-800">
            <strong>தமிழ்:</strong> {card.meaning_ta}
          </p>
        )}
        {card.synonyms?.length > 0 && (
          <p className="text-ink">
            <strong className="text-ink-soft">Synonyms:</strong>{' '}
            <span className="font-bold text-mint-800">{card.synonyms.join(', ')}</span>
          </p>
        )}
        {card.example_sentence && (
          <div className="flex items-start justify-between gap-2 pt-1 text-sm text-ink-soft">
            <p>
              <strong>Example:</strong> {card.example_sentence}
            </p>
            <button
              type="button"
              onClick={() => speakText(card.example_sentence, { speed })}
              className="shrink-0 rounded-lg p-1.5 text-brand-700 hover:bg-white"
              aria-label="Hear example sentence"
              title="Hear example"
            >
              <Volume2 size={16} />
            </button>
          </div>
        )}
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex gap-2">
          <Button variant="secondary" disabled={index === 0} onClick={() => setIndex((i) => Math.max(0, i - 1))}>
            <ChevronLeft size={16} aria-hidden="true" /> Previous
          </Button>
          <Button
            variant="secondary"
            disabled={index >= words.length - 1}
            onClick={() => setIndex((i) => Math.min(words.length - 1, i + 1))}
          >
            Next <ChevronRight size={16} aria-hidden="true" />
          </Button>
        </div>
        <Button onClick={onStartQuiz}>Start Synonym Quiz</Button>
      </div>
    </Card>
  );
}

function ListenMcq({ mode, difficulty, speed }) {
  const [question, setQuestion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState(null);
  const checkMutation = useCheckSynonym();
  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  const loadQuestion = useCallback(
    async (excludeId) => {
      setLoading(true);
      setError('');
      setSelected('');
      setShowHint(false);
      setResult(null);
      try {
        const data = await practiceService.getSynonymQuestion({ mode, difficulty, excludeId });
        setQuestion(data);
        speakText(data.speech_text, { speed: speedRef.current });
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [mode, difficulty],
  );

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await practiceService.getSynonymQuestion({ mode, difficulty });
        if (cancelled) return;
        setError('');
        setSelected('');
        setShowHint(false);
        setResult(null);
        setQuestion(data);
        speakText(data.speech_text, { speed: speedRef.current });
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [mode, difficulty]);

  const handleSubmit = async () => {
    if (!question || !selected) return;
    setError('');
    try {
      const res = await checkMutation.mutateAsync({
        word_id: question.word_id,
        mode,
        selected_answer: selected,
      });
      setResult(res);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  if (loading) return <PageLoader label="Getting a word ready…" />;
  if (error && !question) return <Alert tone="error">{error}</Alert>;
  if (!question) return null;

  return (
    <Card className="mx-auto max-w-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold text-ink-muted">
            {mode === 'choose' ? 'Choose the correct synonym' : 'Choose the correct meaning'}
            <span className="font-tamil ml-2 font-medium">
              {mode === 'choose' ? '· சரியான இணைச்சொல்' : '· சரியான பொருள்'}
            </span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone="neutral">{question.difficulty}</Badge>
          {question.hint_meaning_ta && !result && (
            <Button size="sm" variant="secondary" onClick={() => setShowHint((h) => !h)}>
              <Lightbulb size={14} aria-hidden="true" /> {showHint ? 'Hide hint' : 'Tamil hint'}
            </Button>
          )}
        </div>
      </div>

      {/* Big visible word + Listen buttons */}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <h2 className="text-3xl font-extrabold tracking-tight text-brand-700 sm:text-4xl">{question.speech_text}</h2>
        <Button size="sm" onClick={() => speakText(question.speech_text, { speed })}>
          <Volume2 size={16} aria-hidden="true" /> Listen
        </Button>
        <Button size="sm" variant="secondary" onClick={() => speakText(question.speech_text, { slow: true })}>
          Very Slow
        </Button>
      </div>

      {showHint && question.hint_meaning_ta && !result && (
        <div className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
          <span className="font-tamil">தமிழ் குறிப்பு: {question.hint_meaning_ta}</span>
        </div>
      )}

      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}

      {/* Compact 2x2 Options with Speaker buttons */}
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {question.options.map((opt, idx) => {
          const letter = ['A', 'B', 'C', 'D'][idx];
          const isPicked = selected === opt;
          const isCorrectOpt = result && opt.toLowerCase() === result.correct_answer.toLowerCase();
          const isWrongPick = result && isPicked && !result.is_correct;
          return (
            <div
              key={opt}
              className={cn(
                'flex items-center gap-2 rounded-xl border-2 px-3 py-3 transition',
                !result && isPicked && 'border-brand-500 bg-brand-50 text-brand-900',
                !result && !isPicked && 'border-line bg-white text-ink hover:border-brand-300',
                isCorrectOpt && 'border-mint-500 bg-mint-50 text-mint-900',
                isWrongPick && 'border-rose-400 bg-rose-50 text-rose-900',
              )}
            >
              <button
                type="button"
                disabled={Boolean(result)}
                onClick={() => setSelected(opt)}
                className="flex flex-1 items-center gap-3 text-left text-sm font-bold sm:text-base"
              >
                <span
                  className={cn(
                    'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold',
                    isCorrectOpt
                      ? 'bg-mint-600 text-white'
                      : isWrongPick
                        ? 'bg-rose-600 text-white'
                        : isPicked
                          ? 'bg-brand-600 text-white'
                          : 'bg-paper-deep text-ink-soft',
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
                title="Hear option"
              >
                <Volume2 size={16} />
              </button>
            </div>
          );
        })}
      </div>

      {!result ? (
        <div className="mt-4 flex justify-end">
          <Button
            size="lg"
            className="w-full sm:w-auto"
            disabled={!selected}
            loading={checkMutation.isPending}
            onClick={handleSubmit}
          >
            Check answer
          </Button>
        </div>
      ) : (
        <div
          className={cn(
            'mt-4 rounded-2xl border p-4',
            result.is_correct ? 'border-mint-200 bg-mint-50' : 'border-rose-200 bg-rose-50',
          )}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-base font-extrabold">
              {result.is_correct ? (
                <>
                  <CheckCircle2 size={20} className="text-mint-700" aria-hidden="true" />
                  <span className="text-mint-900">Correct! Well done.</span>
                </>
              ) : (
                <>
                  <XCircle size={20} className="text-rose-700" aria-hidden="true" />
                  <span className="text-rose-900">Correct answer: {result.correct_answer}</span>
                </>
              )}
            </div>
            <Button size="sm" onClick={() => loadQuestion(question.word_id)}>
              Next word
            </Button>
          </div>
          {!result.is_correct && result.selected_option_note && (
            <p className="mt-1.5 text-xs font-semibold text-rose-800">{result.selected_option_note}</p>
          )}
          <div className="mt-2 grid gap-1 text-xs text-ink sm:grid-cols-2 sm:text-sm">
            <p>
              <strong>Meaning:</strong> {result.meaning_en}
            </p>
            {result.meaning_ta && (
              <p className="font-tamil">
                <strong>தமிழ்:</strong> {result.meaning_ta}
              </p>
            )}
            {result.example_sentence && (
              <p className="sm:col-span-2 text-ink-soft">
                <strong>Example:</strong> {result.example_sentence}
              </p>
            )}
          </div>
        </div>
      )}
    </Card>
  );
}

function ListenAndMatch({ difficulty, speed }) {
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
      const data = await practiceService.getMatchRound({ difficulty });
      setRound(data);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [difficulty]);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await practiceService.getMatchRound({ difficulty });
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
  }, [difficulty]);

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
                      {item.word}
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
                  <button
                    key={item.synonym}
                    type="button"
                    disabled={!activeWordId}
                    onClick={() => handleSelectSynonym(item.synonym)}
                    className={cn(
                      'flex w-full items-center rounded-xl border-2 px-3.5 py-3 text-left text-base font-semibold transition',
                      activeWordId
                        ? 'border-line bg-white text-ink hover:border-brand-400 hover:bg-brand-50'
                        : 'border-line bg-paper text-ink-soft',
                      isUsed && 'border-mint-300 bg-mint-50/60',
                    )}
                  >
                    {item.synonym}
                  </button>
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
                {r.meaning_ta && <p className="font-tamil mt-1 text-xs text-ink-soft">{r.meaning_ta}</p>}
              </div>
            ))}
          </div>
        </div>
      )}
    </Card>
  );
}
