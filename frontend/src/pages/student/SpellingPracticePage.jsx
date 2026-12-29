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

import {
  useCheckSpelling,
  useInvalidatePracticeStats,
  usePracticeLessons,
  usePracticeSummary,
  usePracticeWords,
} from '../../features/practice/hooks';
import { useAntonymWords } from '../../features/antonyms/hooks';
import { useOneMarkItems } from '../../features/exam/hooks';
import { practiceService } from '../../services/practiceService';
import { Alert, Badge, Button, Card, EmptyState, Input, PageLoader, ProgressBar } from '../../components/ui';
import ScorePill from '../../components/ScorePill';
import SpellingDictationQuiz from '../../components/SpellingDictationQuiz';
import VoiceControls from '../../components/VoiceControls';
import { getErrorMessage } from '../../services/apiClient';
import { getSavedVoiceName, getSavedVoiceSpeed, setSavedVoiceSpeed, speakText, stopSpeaking } from '../../utils/tts';
import {
  buildLocalSpellingSet,
  checkLocalSynonymAnswer,
  enqueueAttempt,
  flushAttempts,
  revealLocalSynonymAnswer,
} from '../../utils/practiceSync';
import { formatPhraseHint, markUnitActivityDone, recordLastActivity } from '../../utils/studyProgress';
import { getTamilPronunciation } from '../../utils/pronunciationTa';
import { cn } from '../../utils/cn';

const SET_SIZE = 5;

const UNIT_ACCENTS = {
  1: { badge: 'bg-brand-50 text-brand-700 ring-brand-200', strip: 'bg-brand-500' },
  2: { badge: 'bg-mint-50 text-mint-800 ring-mint-200', strip: 'bg-mint-500' },
  3: { badge: 'bg-sun-50 text-sun-700 ring-sun-200', strip: 'bg-sun-400' },
  4: { badge: 'bg-rose-50 text-rose-700 ring-rose-200', strip: 'bg-rose-500' },
  5: { badge: 'bg-brand-50 text-brand-700 ring-brand-200', strip: 'bg-brand-500' },
  6: { badge: 'bg-mint-50 text-mint-800 ring-mint-200', strip: 'bg-mint-500' },
};

function parseUnitParam(raw) {
  if (!raw) return null;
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
  const [voiceName, setVoiceName] = useState(() => getSavedVoiceName());
  const [hubTab, setHubTab] = useState('synonyms'); // 'synonyms' | 'antonyms' | 'onemarks'
  const [session, setSession] = useState(() => parseUnitParam(searchParams.get('unit')));

  const lessonsQuery = usePracticeLessons();
  const summaryQuery = usePracticeSummary();
  const wordsQuery = usePracticeWords();
  const antonymsQuery = useAntonymWords();
  const oneMarksQuery = useOneMarkItems();

  useEffect(() => () => stopSpeaking(), []);

  useEffect(() => {
    if (!session) return;
    recordLastActivity({
      lessonNumber: session.lessonNumber ?? null,
      title: session.title || '',
      type: 'type',
    });
  }, [session]);

  const handleSpeedChange = (next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  };

  const openSession = (next) => {
    recordLastActivity({
      lessonNumber: next.lessonNumber ?? null,
      title: next.title || '',
      type: 'type',
    });
    setSession(next);
    if (next.onlyWrong) setSearchParams({ unit: 'wrong' }, { replace: true });
    else if (next.lessonNumber) setSearchParams({ unit: String(next.lessonNumber) }, { replace: true });
    else setSearchParams({ unit: 'all' }, { replace: true });
  };

  const goHome = () => {
    stopSpeaking();
    flushAttempts();
    setSession(null);
    setSearchParams({}, { replace: true });
  };

  if (lessonsQuery.isLoading || summaryQuery.isLoading) return <PageLoader label="Loading Type the Synonym…" />;

  const lessons = lessonsQuery.data || [];
  const cachedWords = Array.isArray(wordsQuery.data) ? wordsQuery.data : [];
  const totalWords = summaryQuery.data?.published_words_count ?? 0;
  const spCorrect = summaryQuery.data?.spelling_correct ?? 0;
  const spWrong = Math.max(0, (summaryQuery.data?.spelling_attempts ?? 0) - spCorrect);

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          {session && (
            <Button size="sm" variant="secondary" onClick={goHome} className="mt-0.5 shrink-0">
              <ArrowLeft size={16} aria-hidden="true" /> Units
            </Button>
          )}
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              {session ? `Type the Synonym · ${session.title}` : 'Spelling Test (Syllabus Hub)'}
            </h1>
            <p className="font-tamil mt-0.5 text-xs text-ink-soft">
              {session
                ? 'சொல்லைப் பார்த்து அதன் சரியான இணைச்சொல்லை (Synonym) தட்டச்சு செய்யுங்கள். 5 சொற்களும் சரியாகும் வரை மீண்டும் வரும்.'
                : 'ஒத்தசொற்கள், எதிர்ச்சொற்கள் மற்றும் ஒரு மதிப்பெண் சொற்களைக் கேட்டுத் தட்டச்சு செய்து பழகுங்கள்.'}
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

      {!session && (
        <div className="flex flex-wrap gap-1.5 rounded-2xl border border-line bg-white p-1.5 shadow-sm">
          {[
            { key: 'synonyms', label: 'Synonyms (Units 1–6)' },
            { key: 'antonyms', label: 'Antonyms (Opposites)' },
            { key: 'onemarks', label: 'One-Marks (6 Topics)' },
          ].map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                stopSpeaking();
                setHubTab(t.key);
              }}
              className={cn(
                'rounded-xl px-3.5 py-2 text-xs font-extrabold transition sm:text-sm',
                hubTab === t.key ? 'bg-ink text-white shadow-sm' : 'text-ink-soft hover:bg-paper hover:text-ink',
              )}
            >
              {t.label}
            </button>
          ))}
        </div>
      )}

      {!session && hubTab === 'antonyms' ? (
        <SpellingDictationQuiz
          key={`hub-antonyms-spelling-${(antonymsQuery.data || []).length}`}
          items={(antonymsQuery.data || [])
            .filter((w) => w.antonym_display)
            .map((w) => ({
              id: w.antonym_id,
              word: w.antonym_display,
              clueTa: w.antonym_meaning_ta || w.meaning_ta || '',
              hintEn: `Opposite of: ${w.word}`,
              label: 'Antonym',
            }))}
          speed={speed}
          voiceName={voiceName}
          onNextSection={() => {
            stopSpeaking();
            setHubTab('onemarks');
          }}
          nextSectionLabel="Done! Continue to One-Marks Spelling →"
        />
      ) : !session && hubTab === 'onemarks' ? (
        <SpellingDictationQuiz
          key={`hub-onemarks-spelling-${(oneMarksQuery.data || []).length}`}
          items={(oneMarksQuery.data || [])
            .filter((it) =>
              ['abbreviation', 'compound', 'foreign', 'blended', 'clipped', 'british_american'].includes(it.topic),
            )
            .map((it) => ({
              id: it.slug,
              word: it.topic === 'british_american' ? it.answer : it.prompt,
              clueTa: it.meaning_ta || '',
              hintEn:
                it.topic === 'abbreviation'
                  ? `Full form: ${it.answer}`
                  : it.topic === 'british_american'
                    ? `British word: ${it.prompt}`
                    : it.hint || '',
              label: it.topic.replace('_', ' '),
            }))}
          speed={speed}
          voiceName={voiceName}
          onNextSection={() => {
            stopSpeaking();
            setHubTab('synonyms');
          }}
          nextSectionLabel="Done! Back to Synonyms →"
        />
      ) : totalWords === 0 ? (
        <EmptyState
          icon={Headphones}
          title="No vocabulary words yet"
          description="Your teacher needs to publish PDF vocabulary words before Type the Synonym can start."
        />
      ) : !session ? (
        <div className="space-y-4">
          <Card className="border-brand-100 bg-brand-50/40 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="brand">Sets of 5 · Any valid synonym accepted</Badge>
                  <ScorePill correct={spCorrect} wrong={spWrong} showLabels />
                </div>
                <p className="mt-1.5 text-lg font-extrabold text-ink">{totalWords} published words ready</p>
                <p className="text-xs text-ink-soft">
                  Accuracy:{' '}
                  {summaryQuery.data?.spelling_accuracy_percent !== null &&
                  summaryQuery.data?.spelling_accuracy_percent !== undefined
                    ? `${summaryQuery.data.spelling_accuracy_percent}% (${spCorrect}/${summaryQuery.data.spelling_attempts})`
                    : 'Not started yet'}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => openSession({ lessonNumber: null, onlyWrong: false, title: 'All Units (1–6)' })}>
                  <Keyboard size={16} aria-hidden="true" /> Practice All Units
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
            {lessons.map((unit) => {
              const accent = UNIT_ACCENTS[unit.lesson_number] || UNIT_ACCENTS[1];
              return (
                <Card
                  key={unit.lesson_number}
                  className="relative flex flex-col justify-between overflow-hidden p-4 transition duration-150 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift sm:p-5"
                >
                  <span className={cn('absolute inset-x-0 top-0 h-1', accent.strip)} aria-hidden="true" />
                  <div className="pt-0.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={cn(
                          'inline-flex h-7 items-center rounded-lg px-2.5 text-[11px] font-extrabold ring-1',
                          accent.badge,
                        )}
                      >
                        Unit {unit.lesson_number}
                      </span>
                      <ScorePill correct={unit.correct_count || 0} wrong={unit.wrong_count || 0} />
                    </div>
                    <h2 className="mt-3 text-base font-extrabold leading-snug text-ink">{unit.title}</h2>
                    <p className="mt-0.5 text-[11px] font-semibold text-ink-muted">{unit.total_words} words</p>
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
                    <Keyboard size={15} aria-hidden="true" /> Start Set of 5
                  </Button>
                </Card>
              );
            })}
          </div>
        </div>
      ) : (
        <TypeSynonymRunner
          key={`${session.lessonNumber ?? 'all'}-${session.onlyWrong}`}
          lessonNumber={session.lessonNumber}
          onlyWrong={session.onlyWrong}
          unitTotalWords={
            session.lessonNumber
              ? lessons.find((u) => u.lesson_number === session.lessonNumber)?.total_words || totalWords
              : totalWords
          }
          cachedWords={cachedWords}
          speed={speed}
          onBack={goHome}
        />
      )}
    </div>
  );
}

function TypeSynonymRunner({ lessonNumber, onlyWrong, unitTotalWords, cachedWords, speed, onBack }) {
  const invalidateStats = useInvalidatePracticeStats();
  const [initialList] = useState(() => {
    if (onlyWrong || cachedWords.length === 0) return null;
    const built = buildLocalSpellingSet({
      words: cachedWords,
      lessonNumber: lessonNumber ?? undefined,
      count: SET_SIZE,
    });
    return built.length > 0 ? built : null;
  });
  const [setNumber, setSetNumber] = useState(1);
  const [seenIds, setSeenIds] = useState(() => (initialList ? initialList.map((w) => w.word_id) : []));
  const [setWords, setSetWords] = useState(() => initialList || []);
  const [roundWords, setRoundWords] = useState(() => initialList || []);
  const [roundNumber, setRoundNumber] = useState(1);
  const [idx, setIdx] = useState(0);
  const [retryQueue, setRetryQueue] = useState([]);
  const [masteredIds, setMasteredIds] = useState(() => new Set());
  const [retriedIds, setRetriedIds] = useState(() => new Set());
  const [setComplete, setSetComplete] = useState(false);

  const [answer, setAnswer] = useState('');
  const [attemptsOnWord, setAttemptsOnWord] = useState(0);
  const [wordNeedsRepeat, setWordNeedsRepeat] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(() => initialList === null);
  const [error, setError] = useState('');
  const checkMutation = useCheckSpelling();
  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  const loadNewSet = useCallback(
    async (excludeIds, nextSetNum) => {
      setError('');
      setSetComplete(false);
      setAnswer('');
      setAttemptsOnWord(0);
      setWordNeedsRepeat(false);
      setShowHint(false);
      setResult(null);
      setRetryQueue([]);
      setMasteredIds(new Set());
      setRetriedIds(new Set());
      setRoundNumber(1);
      setIdx(0);

      if (!onlyWrong && cachedWords.length > 0) {
        const list = buildLocalSpellingSet({
          words: cachedWords,
          lessonNumber: lessonNumber ?? undefined,
          count: SET_SIZE,
          excludeIds,
        });
        if (list.length > 0) {
          setSetWords(list);
          setRoundWords(list);
          setSetNumber(nextSetNum);
          setSeenIds((prev) => [...new Set([...prev, ...list.map((w) => w.word_id)])]);
          setLoading(false);
          speakText(list[0].question_word || list[0].speech_text, { speed: speedRef.current });
          return;
        }
      }

      setLoading(true);
      try {
        const data = await practiceService.getSpellingSet({
          lessonNumber: onlyWrong ? undefined : (lessonNumber ?? undefined),
          onlyWrong,
          count: SET_SIZE,
          excludeIds,
        });
        const list = Array.isArray(data) ? data : [];
        if (list.length === 0) {
          setError('No words found for this selection.');
          setSetWords([]);
          setRoundWords([]);
          return;
        }
        setSetWords(list);
        setRoundWords(list);
        setSetNumber(nextSetNum);
        setSeenIds((prev) => [...new Set([...prev, ...list.map((w) => w.word_id)])]);
        speakText(list[0].question_word || list[0].speech_text, { speed: speedRef.current });
      } catch (err) {
        setSetWords([]);
        setRoundWords([]);
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [lessonNumber, onlyWrong, cachedWords],
  );

  useEffect(() => {
    if (initialList !== null) {
      speakText(initialList[0].question_word || initialList[0].speech_text, { speed: speedRef.current });
      return () => {};
    }
    let cancelled = false;
    (async () => {
      try {
        const data = await practiceService.getSpellingSet({
          lessonNumber: onlyWrong ? undefined : (lessonNumber ?? undefined),
          onlyWrong,
          count: SET_SIZE,
        });
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        if (list.length === 0) {
          setError('No words found for this selection.');
          return;
        }
        setSetWords(list);
        setRoundWords(list);
        setSeenIds(list.map((w) => w.word_id));
        speakText(list[0].question_word || list[0].speech_text, { speed: speedRef.current });
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lessonNumber, onlyWrong, initialList]);

  const current = roundWords[idx] || null;
  const wordDone = Boolean(result?.is_correct || result?.expected_word);

  const handleCheck = async (e) => {
    e.preventDefault();
    if (!current || wordDone) return;
    if (!answer.trim()) {
      setError('Type a synonym before checking.');
      return;
    }
    setError('');

    // 0ms instant checking when word is cached locally
    if (current.word_obj) {
      const res = checkLocalSynonymAnswer(current.word_obj, answer);
      setResult(res);
      setAttemptsOnWord((n) => n + 1);
      enqueueAttempt({
        word_id: current.word_id,
        activity_type: 'spelling',
        submitted_answer: answer.trim(),
      });
      if (!res.is_correct) {
        setRetriedIds((prev) => new Set([...prev, current.word_id]));
        setWordNeedsRepeat(true);
      } else {
        if (!wordNeedsRepeat) {
          setMasteredIds((prev) => new Set([...prev, current.word_id]));
        }
      }
      return;
    }

    try {
      const res = await checkMutation.mutateAsync({
        word_id: current.word_id,
        answer,
        reveal: false,
      });
      setResult(res);
      setAttemptsOnWord((n) => n + 1);
      if (!res.is_correct) {
        setRetriedIds((prev) => new Set([...prev, current.word_id]));
        setWordNeedsRepeat(true);
      } else {
        if (!wordNeedsRepeat) {
          setMasteredIds((prev) => new Set([...prev, current.word_id]));
        }
      }
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleReveal = async () => {
    if (!current) return;
    setError('');
    if (current.word_obj) {
      setResult(revealLocalSynonymAnswer(current.word_obj, answer));
      setRetriedIds((prev) => new Set([...prev, current.word_id]));
      setWordNeedsRepeat(true);
      return;
    }
    try {
      const res = await checkMutation.mutateAsync({
        word_id: current.word_id,
        answer,
        reveal: true,
      });
      setResult(res);
      setRetriedIds((prev) => new Set([...prev, current.word_id]));
      setWordNeedsRepeat(true);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleNext = () => {
    if (!current) return;
    const nextRetry = wordNeedsRepeat
      ? retryQueue.some((w) => w.word_id === current.word_id)
        ? retryQueue
        : [...retryQueue, current]
      : retryQueue;

    setAnswer('');
    setAttemptsOnWord(0);
    setWordNeedsRepeat(false);
    setShowHint(false);
    setResult(null);
    setError('');

    if (idx < roundWords.length - 1) {
      const nextIdx = idx + 1;
      setIdx(nextIdx);
      setRetryQueue(nextRetry);
      speakText(roundWords[nextIdx].question_word || roundWords[nextIdx].speech_text, { speed: speedRef.current });
      return;
    }

    if (nextRetry.length > 0) {
      setRoundWords(nextRetry);
      setRetryQueue([]);
      setIdx(0);
      setRoundNumber((r) => r + 1);
      speakText(nextRetry[0].question_word || nextRetry[0].speech_text, { speed: speedRef.current });
      return;
    }

    setRetryQueue([]);
    setSetComplete(true);
    if (!onlyWrong) {
      markUnitActivityDone(lessonNumber, 'type');
    }
    flushAttempts().then(invalidateStats);
  };

  if (loading) return <PageLoader label="Preparing a set of 5 words…" />;
  if (error && setWords.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title={onlyWrong ? 'No wrong words to retry!' : 'Could not load words'}
        description={error}
        action={<Button onClick={onBack}>Back to Units</Button>}
      />
    );
  }

  if (setComplete) {
    const setTotal = setWords.length;
    const retriedWords = setWords.filter((w) => retriedIds.has(w.word_id));
    const firstTryCount = Math.max(0, setTotal - retriedWords.length);
    return (
      <Card className="mx-auto max-w-xl p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-50 text-mint-700">
          <CheckCircle2 size={30} aria-hidden="true" />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <Badge tone="mint">Set {setNumber} Complete</Badge>
        </div>
        <h2 className="mt-3 text-2xl font-extrabold text-ink">All {setTotal} synonyms mastered!</h2>
        <p className="font-tamil mt-1 text-sm text-ink-soft">
          அருமை! இந்த செட்டில் உள்ள எல்லா சொற்களையும் சரியாக தட்டச்சு செய்தீர்கள்.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 text-left">
          <div className="rounded-2xl border border-mint-200 bg-mint-50/70 px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-mint-800">Mastered</p>
            <p className="mt-0.5 text-2xl font-extrabold text-mint-900">
              {setTotal}/{setTotal}
            </p>
          </div>
          <div className="rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-brand-800">Got right first try</p>
            <p className="mt-0.5 text-2xl font-extrabold text-brand-900">
              {firstTryCount}/{setTotal}
            </p>
          </div>
        </div>

        {retriedWords.length > 0 && (
          <div className="mt-4 rounded-2xl border border-sun-200 bg-sun-50/70 p-4 text-left">
            <p className="text-xs font-extrabold text-sun-900">
              Words you retried ({retriedWords.length}) — keep them in mind!
            </p>
            <ul className="mt-2 space-y-2">
              {retriedWords.map((w) => {
                const syns = w.word_obj?.synonyms || [];
                const wordLabel = w.question_word || w.speech_text;
                return (
                  <li
                    key={w.word_id}
                    className="flex items-start justify-between gap-2 rounded-xl bg-white/90 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-extrabold text-ink">
                        {wordLabel}
                        {syns.length > 0 && <span className="font-semibold text-mint-700"> → {syns[0]}</span>}
                      </p>
                      {w.hint_meaning_ta && <p className="font-tamil mt-0.5 text-brand-800">{w.hint_meaning_ta}</p>}
                    </div>
                    <button
                      type="button"
                      onClick={() => speakText(wordLabel, { speed: speedRef.current })}
                      className="shrink-0 rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                      aria-label={`Listen to ${wordLabel}`}
                    >
                      <Volume2 size={15} />
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={() => loadNewSet(seenIds, setNumber + 1)}>
            Next 5 words
          </Button>
          <Button size="lg" variant="secondary" onClick={onBack}>
            Back to Units
          </Button>
        </div>
      </Card>
    );
  }

  if (!current) return null;

  const isLastInRound = idx === roundWords.length - 1;
  const willRepeatCount = wordNeedsRepeat
    ? retryQueue.some((w) => w.word_id === current.word_id)
      ? retryQueue.length
      : retryQueue.length + 1
    : retryQueue.length;
  const questionText = current.question_word || current.speech_text;
  const progressPct = setWords.length ? Math.round((masteredIds.size / setWords.length) * 100) : 0;
  const toRetryCount = [...retriedIds].filter((id) => !masteredIds.has(id)).length;
  const phraseHint = current.hint_pattern
    ? {
        wordCount: current.hint_word_count || 1,
        letterCount: current.letter_count || 0,
        pattern: current.hint_pattern,
      }
    : current.word_obj?.synonyms?.[0]
      ? formatPhraseHint(current.word_obj.synonyms[0])
      : null;

  return (
    <Card className="mx-auto max-w-xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-2">
          <Badge tone="mint">
            Set {setNumber} · {masteredIds.size}/{setWords.length} mastered
            {unitTotalWords ? ` · ${unitTotalWords} total` : ''}
          </Badge>
          {roundNumber > 1 && <Badge tone="sun">Repeat round {roundNumber}</Badge>}
          {current.lesson_number && (
            <Badge tone="brand">
              Unit {current.lesson_number}
              {current.lesson_title ? ` · ${current.lesson_title}` : ''}
            </Badge>
          )}
        </div>
        <div className="flex items-center gap-2">
          {toRetryCount > 0 && <Badge tone="sun">To retry: {toRetryCount}</Badge>}
          <span className="text-xs font-bold text-ink-muted">
            {idx + 1}/{roundWords.length}
          </span>
        </div>
      </div>

      <ProgressBar value={progressPct} tone="mint" className="mt-3" label="Set mastery progress" />

      <div className="mt-4">
        <p className="text-xs font-bold uppercase tracking-wide text-ink-muted">Type a synonym for:</p>
        <div className="mt-1 flex flex-wrap items-baseline gap-2">
          <h2 className="text-3xl font-extrabold tracking-tight text-brand-800 sm:text-4xl">{questionText}</h2>
          {getTamilPronunciation(questionText) && (
            <span className="font-tamil text-lg font-bold text-ink-soft sm:text-xl">
              ({getTamilPronunciation(questionText)})
            </span>
          )}
        </div>
      </div>

      {current.hint_meaning_ta && (
        <p className="font-tamil mt-3 rounded-xl bg-paper px-3 py-2 text-sm font-semibold text-brand-800">
          தமிழ் பொருள்: {current.hint_meaning_ta}
        </p>
      )}

      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="md" onClick={() => speakText(questionText, { speed })}>
          <Volume2 size={18} aria-hidden="true" /> Listen
        </Button>
        <Button size="md" variant="secondary" onClick={() => speakText(questionText, { slow: true })}>
          <Headphones size={16} aria-hidden="true" /> Very Slow
        </Button>
        {current.first_letter && !wordDone && (
          <Button size="md" variant="secondary" onClick={() => setShowHint(true)}>
            <Lightbulb size={16} aria-hidden="true" /> Hint
          </Button>
        )}
      </div>

      {showHint && current.first_letter && !wordDone && (
        <p className="mt-2.5 text-sm font-bold text-amber-800">
          {phraseHint?.pattern ? (
            <>
              Hint: {phraseHint.wordCount > 1 ? `${phraseHint.wordCount} words` : `${phraseHint.letterCount} letters`}:{' '}
              <code className="rounded bg-amber-100 px-2 py-0.5 font-mono tracking-wider text-amber-900">
                {phraseHint.pattern}
              </code>
            </>
          ) : (
            <>
              Hint: Starts with <code className="rounded bg-amber-100 px-1.5 py-0.5">{current.first_letter}</code>
              {current.letter_count > 0 ? ` · ${current.letter_count} letters` : ''}
            </>
          )}
        </p>
      )}

      <form onSubmit={handleCheck} className="mt-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="synonym-input" className="block text-sm font-bold text-ink">
            Type a synonym:
          </label>
          {phraseHint && phraseHint.wordCount > 1 && <Badge tone="sun">{phraseHint.wordCount} words</Badge>}
        </div>
        <Input
          id="synonym-input"
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Type synonym here (any case)…"
          autoCapitalize="none"
          autoCorrect="off"
          autoComplete="off"
          spellCheck={false}
          disabled={wordDone}
          className="py-3 text-lg font-bold tracking-wide"
        />
        {error && <Alert tone="error">{error}</Alert>}

        {!wordDone && (
          <div className="flex flex-wrap gap-2">
            <Button type="submit" size="lg" loading={checkMutation.isPending}>
              Check synonym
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
            result.is_correct ? 'border-mint-200 bg-mint-50' : 'border-rose-200 bg-rose-50',
          )}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-1 items-center gap-2 text-sm font-extrabold text-ink sm:text-base">
              {result.is_correct ? (
                <CheckCircle2 size={20} className="shrink-0 text-mint-700" aria-hidden="true" />
              ) : (
                <XCircle size={20} className="shrink-0 text-rose-700" aria-hidden="true" />
              )}
              <span className="min-w-0">{result.message}</span>
            </div>
            {wordDone && (
              <Button size="sm" onClick={handleNext} className="shrink-0">
                {isLastInRound
                  ? willRepeatCount > 0
                    ? `Repeat ${willRepeatCount} word(s)`
                    : 'Finish set'
                  : 'Next word'}
              </Button>
            )}
          </div>

          {wordNeedsRepeat && wordDone && (
            <p className="mt-1.5 text-xs font-bold text-amber-800">
              This word will repeat in this set until you type it right on your own.
            </p>
          )}

          {wordDone && (
            <div className="mt-2.5 space-y-1 text-sm text-ink">
              {result.synonyms?.length > 0 && (
                <p>
                  <strong>Synonyms:</strong>{' '}
                  <span className="font-extrabold text-mint-800">{result.synonyms.join(', ')}</span>
                </p>
              )}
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
              {result.example_sentence && (
                <div className="pt-1 text-xs text-ink-soft">
                  <p>
                    <strong>Example:</strong> {result.example_sentence}
                  </p>
                  {result.example_sentence_ta && (
                    <p className="font-tamil mt-0.5 font-medium text-brand-800">{result.example_sentence_ta}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
