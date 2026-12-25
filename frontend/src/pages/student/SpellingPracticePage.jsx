import { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Eye, Headphones, RotateCcw, Volume2, XCircle } from 'lucide-react';

import { useCheckSpelling, usePracticeSummary } from '../../features/practice/hooks';
import { practiceService } from '../../services/practiceService';
import { Alert, Badge, Button, Card, EmptyState, Input, PageHeader, PageLoader, Select } from '../../components/ui';
import { getErrorMessage } from '../../services/apiClient';
import { speakText, stopSpeaking } from '../../utils/tts';
import { cn } from '../../utils/cn';

export default function SpellingPracticePage() {
  const [difficulty, setDifficulty] = useState('');
  const [onlyWrong, setOnlyWrong] = useState(false);
  const [current, setCurrent] = useState(null);
  const [answer, setAnswer] = useState('');
  const [attemptsOnWord, setAttemptsOnWord] = useState(0);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const summaryQuery = usePracticeSummary();
  const checkMutation = useCheckSpelling();

  useEffect(() => () => stopSpeaking(), []);

  const loadNext = useCallback(
    async (excludeId) => {
      setLoading(true);
      setError('');
      setAnswer('');
      setAttemptsOnWord(0);
      setResult(null);
      try {
        const data = await practiceService.getSpellingNext({
          difficulty: difficulty || undefined,
          onlyWrong,
          excludeId,
        });
        setCurrent(data);
        speakText(data.speech_text);
      } catch (err) {
        setCurrent(null);
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [difficulty, onlyWrong],
  );

  const hasPublishedWords = (summaryQuery.data?.published_words_count ?? 0) > 0;

  useEffect(() => {
    let cancelled = false;
    if (!hasPublishedWords) return () => {};
    (async () => {
      try {
        const data = await practiceService.getSpellingNext({
          difficulty: difficulty || undefined,
          onlyWrong,
        });
        if (cancelled) return;
        setError('');
        setAnswer('');
        setAttemptsOnWord(0);
        setResult(null);
        setCurrent(data);
        speakText(data.speech_text);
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
  }, [hasPublishedWords, difficulty, onlyWrong]);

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

  if (summaryQuery.isLoading) return <PageLoader label="Loading Listen & Spell…" />;

  const summary = summaryQuery.data;
  const hasWords = (summary?.published_words_count || 0) > 0;
  const revealed = Boolean(result?.expected_word);

  return (
    <div className="space-y-6 animate-fade-up">
      <PageHeader
        eyebrow="Listen and Spell"
        title="Hear the word and type it"
        description="Spelling is case-sensitive. Check capital and small letters carefully (for example: Holiday ≠ holiday)."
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

      {/* Mode switch */}
      <div className="flex flex-wrap gap-2">
        <Button variant={!onlyWrong ? 'primary' : 'secondary'} size="sm" onClick={() => setOnlyWrong(false)}>
          All words
        </Button>
        <Button variant={onlyWrong ? 'primary' : 'secondary'} size="sm" onClick={() => setOnlyWrong(true)}>
          <RotateCcw size={14} aria-hidden="true" /> Retry wrong words
        </Button>
      </div>

      {!hasWords ? (
        <EmptyState
          icon={Headphones}
          title="No vocabulary words yet"
          description="Your teacher needs to publish vocabulary words before Listen & Spell can start."
        />
      ) : loading ? (
        <PageLoader label="Getting a word ready…" />
      ) : error && !current ? (
        <Alert tone="info">{error}</Alert>
      ) : current ? (
        <Card className="mx-auto max-w-xl p-6 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge tone="brand">Case-sensitive spelling</Badge>
            <Badge tone="neutral">{current.difficulty}</Badge>
          </div>

          <p className="mt-5 text-lg font-extrabold text-ink">Listen carefully. The spelling is hidden.</p>
          {current.hint_meaning_ta && (
            <p className="font-tamil mt-1 text-sm text-ink-soft">Tamil hint: {current.hint_meaning_ta}</p>
          )}

          {/* Speaker buttons */}
          <div className="mt-5 flex flex-wrap gap-3">
            <Button size="lg" onClick={() => speakText(current.speech_text)} className="px-6">
              <Volume2 size={20} aria-hidden="true" /> Play word
            </Button>
            <Button size="lg" variant="secondary" onClick={() => speakText(current.speech_text, { slow: true })}>
              <Headphones size={18} aria-hidden="true" /> Slow
            </Button>
          </div>

          <form onSubmit={handleCheck} className="mt-6 space-y-4">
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
              className="py-3.5 text-lg font-bold tracking-wide"
            />
            {error && <Alert tone="error">{error}</Alert>}

            {!revealed && (
              <div className="flex flex-wrap gap-3">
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
                'mt-6 rounded-2xl border p-5',
                result.is_correct
                  ? 'border-mint-200 bg-mint-50'
                  : result.case_mismatch_only
                    ? 'border-amber-200 bg-amber-50'
                    : 'border-rose-200 bg-rose-50',
              )}
            >
              <div className="flex items-center gap-2 text-base font-extrabold text-ink">
                {result.is_correct ? (
                  <CheckCircle2 size={22} className="text-mint-700" aria-hidden="true" />
                ) : (
                  <XCircle
                    size={22}
                    className={result.case_mismatch_only ? 'text-amber-700' : 'text-rose-700'}
                    aria-hidden="true"
                  />
                )}
                <span>{result.message}</span>
              </div>

              {revealed && (
                <div className="mt-3 space-y-1.5 text-sm text-ink">
                  <p className="text-lg font-extrabold text-brand-800">{result.expected_word}</p>
                  {result.meaning_en && (
                    <p>
                      <strong>Meaning:</strong> {result.meaning_en}
                    </p>
                  )}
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
              )}
            </div>
          )}

          {revealed && (
            <div className="mt-5">
              <Button size="lg" onClick={() => loadNext(current.word_id)}>
                Next word
              </Button>
            </div>
          )}
        </Card>
      ) : null}
    </div>
  );
}
