import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Headphones, Link2, RotateCcw, Volume2, XCircle } from 'lucide-react';

import { useCheckMatch, useCheckSynonym, usePracticeSummary } from '../../features/practice/hooks';
import { practiceService } from '../../services/practiceService';
import { Alert, Badge, Button, Card, EmptyState, PageHeader, PageLoader, Select } from '../../components/ui';
import { getErrorMessage } from '../../services/apiClient';
import { speakText, stopSpeaking } from '../../utils/tts';
import { cn } from '../../utils/cn';

const MODES = [
  { id: 'choose', label: 'Listen & Choose', hint: 'Hear a word and pick its synonym', icon: Headphones },
  { id: 'match', label: 'Listen & Match', hint: 'Match 4 words with their synonyms', icon: Link2 },
  { id: 'meaning', label: 'Listen & Meaning', hint: 'Hear a word and pick its meaning', icon: Volume2 },
];

export default function SynonymsPracticePage() {
  const [mode, setMode] = useState('choose');
  const [difficulty, setDifficulty] = useState('');
  const summaryQuery = usePracticeSummary();

  useEffect(() => () => stopSpeaking(), []);

  if (summaryQuery.isLoading) return <PageLoader label="Loading Synonyms Practice…" />;

  const summary = summaryQuery.data;

  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader
        eyebrow="Synonyms Practice"
        title="Listen and learn words"
        description="Tap Listen, choose the right answer, and read the simple English and Tamil meanings."
        actions={
          <Select
            value={difficulty}
            onChange={(e) => setDifficulty(e.target.value)}
            className="w-40"
            aria-label="Filter by difficulty"
          >
            <option value="">All levels</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </Select>
        }
      />

      {/* Big mode tabs */}
      <div className="grid gap-3 sm:grid-cols-3" role="tablist" aria-label="Synonym practice activities">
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
                'flex items-start gap-3 rounded-2xl border p-4 text-left transition',
                active
                  ? 'border-brand-400 bg-brand-50 shadow-soft'
                  : 'border-line bg-white hover:border-brand-200 hover:bg-paper/60',
              )}
            >
              <span
                className={cn(
                  'flex h-10 w-10 shrink-0 items-center justify-center rounded-xl',
                  active ? 'bg-brand-600 text-white' : 'bg-paper-deep text-brand-700',
                )}
              >
                <Icon size={20} aria-hidden="true" />
              </span>
              <span>
                <span className="block text-base font-extrabold text-ink">{m.label}</span>
                <span className="mt-0.5 block text-xs text-ink-soft">{m.hint}</span>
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
      ) : mode === 'match' ? (
        <ListenAndMatch key={`match-${difficulty}`} difficulty={difficulty || undefined} />
      ) : (
        <ListenMcq key={`${mode}-${difficulty}`} mode={mode} difficulty={difficulty || undefined} />
      )}
    </div>
  );
}

function ListenMcq({ mode, difficulty }) {
  const [question, setQuestion] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState('');
  const [result, setResult] = useState(null);
  const checkMutation = useCheckSynonym();

  const loadQuestion = useCallback(
    async (excludeId) => {
      setLoading(true);
      setError('');
      setSelected('');
      setResult(null);
      try {
        const data = await practiceService.getSynonymQuestion({ mode, difficulty, excludeId });
        setQuestion(data);
        speakText(data.speech_text);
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
        setResult(null);
        setQuestion(data);
        speakText(data.speech_text);
      } catch (err) {
        if (cancelled) return;
        setError(getErrorMessage(err));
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
    <Card className="mx-auto max-w-2xl p-6 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Badge tone="brand">{mode === 'choose' ? 'Listen & Choose Synonym' : 'Listen & Identify Meaning'}</Badge>
        <Badge tone="neutral">{question.difficulty}</Badge>
      </div>

      <p className="mt-5 text-lg font-extrabold text-ink sm:text-xl">
        {mode === 'choose' ? 'Listen to the word and choose the correct synonym:' : 'Listen and choose the meaning:'}
      </p>

      {/* Big Speaker Buttons */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <Button size="lg" onClick={() => speakText(question.speech_text)} className="px-6">
          <Volume2 size={20} aria-hidden="true" /> Listen
        </Button>
        <Button size="lg" variant="secondary" onClick={() => speakText(question.speech_text, { slow: true })}>
          <Headphones size={18} aria-hidden="true" /> Slow
        </Button>
        {result && <span className="text-xl font-extrabold text-brand-700">{result.word}</span>}
      </div>

      {error && (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      )}

      {/* 4 Big Options */}
      <div className="mt-6 grid gap-3">
        {question.options.map((opt, idx) => {
          const letter = ['A', 'B', 'C', 'D'][idx];
          const isPicked = selected === opt;
          const isCorrectOpt = result && opt.toLowerCase() === result.correct_answer.toLowerCase();
          const isWrongPick = result && isPicked && !result.is_correct;
          return (
            <button
              key={opt}
              type="button"
              disabled={Boolean(result)}
              onClick={() => setSelected(opt)}
              className={cn(
                'flex items-center gap-4 rounded-2xl border-2 px-4 py-4 text-left text-base font-semibold transition',
                !result && isPicked && 'border-brand-500 bg-brand-50 text-brand-900',
                !result && !isPicked && 'border-line bg-white text-ink hover:border-brand-300 hover:bg-paper',
                isCorrectOpt && 'border-mint-500 bg-mint-50 text-mint-900',
                isWrongPick && 'border-rose-400 bg-rose-50 text-rose-900',
              )}
            >
              <span
                className={cn(
                  'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold',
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
          );
        })}
      </div>

      {!result ? (
        <div className="mt-6">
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
        <div className="mt-6 space-y-4">
          <div
            className={cn(
              'rounded-2xl border p-5',
              result.is_correct ? 'border-mint-200 bg-mint-50' : 'border-rose-200 bg-rose-50',
            )}
          >
            <div className="flex items-center gap-2 text-lg font-extrabold">
              {result.is_correct ? (
                <>
                  <CheckCircle2 size={22} className="text-mint-700" aria-hidden="true" />
                  <span className="text-mint-900">Correct! Well done.</span>
                </>
              ) : (
                <>
                  <XCircle size={22} className="text-rose-700" aria-hidden="true" />
                  <span className="text-rose-900">Not quite. Correct answer: {result.correct_answer}</span>
                </>
              )}
            </div>
            <div className="mt-3 space-y-1.5 text-sm text-ink">
              <p>
                <strong>Word:</strong> {result.word}
              </p>
              <p>
                <strong>Meaning:</strong> {result.meaning_en}
              </p>
              {result.meaning_ta && (
                <p className="font-tamil">
                  <strong>Tamil:</strong> {result.meaning_ta}
                </p>
              )}
              {result.synonyms?.length > 0 && (
                <p>
                  <strong>Synonyms:</strong> {result.synonyms.join(', ')}
                </p>
              )}
              {result.example_sentence && (
                <p>
                  <strong>Example:</strong> {result.example_sentence}
                </p>
              )}
            </div>
          </div>
          <Button size="lg" onClick={() => loadQuestion(question.word_id)} className="w-full sm:w-auto">
            Next word
          </Button>
        </div>
      )}
    </Card>
  );
}

function ListenAndMatch({ difficulty }) {
  const [round, setRound] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeWordId, setActiveWordId] = useState(null);
  const [matches, setMatches] = useState({}); // wordId -> synonym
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
        if (cancelled) return;
        setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [difficulty]);

  const handleSelectWord = (item) => {
    speakText(item.word);
    if (result) return;
    setActiveWordId(item.id);
  };

  const handleSelectSynonym = (synonym) => {
    if (result || !activeWordId) return;
    setMatches((prev) => {
      const updated = { ...prev };
      // Release synonym if previously assigned to another word.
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
    <Card className="mx-auto max-w-3xl p-6 sm:p-8">
      <Badge tone="brand">Listen &amp; Match (4 pairs)</Badge>
      <p className="mt-4 text-lg font-extrabold text-ink">
        Step 1: Tap a word on the left to hear it. Step 2: Tap its synonym on the right.
      </p>

      {error && (
        <Alert tone="error" className="mt-4">
          {error}
        </Alert>
      )}

      {!result ? (
        <>
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            <div className="space-y-3">
              <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">Listen to word</p>
              {round.words.map((item) => {
                const selected = activeWordId === item.id;
                const paired = matches[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectWord(item)}
                    className={cn(
                      'flex w-full items-center justify-between gap-2 rounded-2xl border-2 px-4 py-4 text-left text-base font-bold transition',
                      selected
                        ? 'border-brand-500 bg-brand-50 text-brand-900'
                        : paired
                          ? 'border-mint-300 bg-mint-50/60 text-ink'
                          : 'border-line bg-white text-ink hover:border-brand-300',
                    )}
                  >
                    <span className="flex items-center gap-2">
                      <Volume2 size={18} className="shrink-0 text-brand-600" aria-hidden="true" />
                      {item.word}
                    </span>
                    {paired && <span className="truncate text-xs font-semibold text-mint-800">→ {paired}</span>}
                  </button>
                );
              })}
            </div>
            <div className="space-y-3">
              <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">Match with synonym</p>
              {round.synonyms.map((item) => {
                const isUsed = usedSynonyms.has(item.synonym);
                return (
                  <button
                    key={item.synonym}
                    type="button"
                    disabled={!activeWordId}
                    onClick={() => handleSelectSynonym(item.synonym)}
                    className={cn(
                      'flex w-full items-center rounded-2xl border-2 px-4 py-4 text-left text-base font-semibold transition',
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

          <div className="mt-6 flex flex-wrap gap-3">
            <Button size="lg" disabled={matchedCount < 4} loading={checkMutation.isPending} onClick={handleCheck}>
              Check matches ({matchedCount}/4)
            </Button>
            <Button size="lg" variant="secondary" onClick={loadRound}>
              <RotateCcw size={16} aria-hidden="true" /> New words
            </Button>
          </div>
        </>
      ) : (
        <div className="mt-6 space-y-4">
          <div className="rounded-2xl border border-brand-200 bg-brand-50 p-4 text-lg font-extrabold text-brand-900">
            Score: {result.score} / {result.total}
          </div>
          <div className="space-y-3">
            {result.results.map((r) => (
              <div
                key={r.word_id}
                className={cn(
                  'rounded-2xl border p-4',
                  r.is_correct ? 'border-mint-200 bg-mint-50' : 'border-rose-200 bg-rose-50',
                )}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-base font-extrabold text-ink">
                    {r.is_correct ? (
                      <CheckCircle2 size={18} className="text-mint-700" aria-hidden="true" />
                    ) : (
                      <XCircle size={18} className="text-rose-700" aria-hidden="true" />
                    )}
                    <span>{r.word}</span>
                    <button
                      type="button"
                      onClick={() => speakText(r.word)}
                      className="rounded-lg p-1 text-brand-700 hover:bg-white"
                      aria-label={`Listen to ${r.word}`}
                    >
                      <Volume2 size={15} />
                    </button>
                  </div>
                  <span className="text-sm font-bold text-ink">
                    {r.is_correct
                      ? r.correct_synonym
                      : `Correct: ${r.correct_synonym} (you picked: ${r.selected_synonym})`}
                  </span>
                </div>
                <p className="mt-1.5 text-xs text-ink-soft">{r.meaning_en}</p>
                {r.meaning_ta && <p className="font-tamil mt-0.5 text-xs text-ink-soft">{r.meaning_ta}</p>}
              </div>
            ))}
          </div>
          <Button size="lg" onClick={loadRound}>
            Next 4 words
          </Button>
        </div>
      )}
    </Card>
  );
}
