import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Headphones,
  Keyboard,
  Lightbulb,
  Link2,
  RotateCcw,
  ThumbsUp,
  Volume2,
  XCircle,
} from 'lucide-react';

import {
  useCheckMatch,
  useInvalidatePracticeStats,
  usePracticeLessons,
  usePracticeWords,
  useSubmitSynonymTest,
} from '../../features/practice/hooks';
import { practiceService } from '../../services/practiceService';
import { Alert, Badge, Button, Card, EmptyState, PageLoader, ProgressBar } from '../../components/ui';
import ScorePill from '../../components/ScorePill';
import VoiceControls from '../../components/VoiceControls';
import TravelAudioPlayer from '../../components/TravelAudioPlayer';
import { getErrorMessage } from '../../services/apiClient';
import {
  getSavedAutoPlay,
  getSavedVoiceName,
  getSavedVoiceSpeed,
  preloadAudioBatch,
  preloadAudioClip,
  preloadAudioPriority,
  setSavedVoiceSpeed,
  speakAnswerThenTamil,
  speakTamil,
  speakText,
  stopSpeaking,
} from '../../utils/tts';
import {
  buildLocalMatchRound,
  buildLocalTestQuestions,
  enqueueAttempt,
  flushAttempts,
  gradeLocalTestQuestion,
  primarySynonym,
} from '../../utils/practiceSync';
import {
  getFirstUnfinishedSet,
  getUnitProgress,
  markStudySetDone,
  markUnitActivityDone,
  readStudyProgress,
  recordLastActivity,
} from '../../utils/studyProgress';
import { getTamilPronunciation } from '../../utils/pronunciationTa';
import VocabImageCard from '../../components/VocabImageCard';
import { cn } from '../../utils/cn';

function TamilReadHint({ word, className }) {
  const ta = getTamilPronunciation(word);
  if (!ta) return null;
  return <span className={cn('font-tamil font-bold text-ink-soft', className)}>({ta})</span>;
}

const TEST_SET_SIZE = 5;

function chunkArray(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) {
    out.push(items.slice(i, i + size));
  }
  return out;
}

const UNIT_ACCENTS = {
  1: { badge: 'bg-brand-50 text-brand-700 ring-brand-200', strip: 'bg-brand-500' },
  2: { badge: 'bg-mint-50 text-mint-800 ring-mint-200', strip: 'bg-mint-500' },
  3: { badge: 'bg-sun-50 text-sun-700 ring-sun-200', strip: 'bg-sun-400' },
  4: { badge: 'bg-rose-50 text-rose-700 ring-rose-200', strip: 'bg-rose-500' },
  5: { badge: 'bg-brand-50 text-brand-700 ring-brand-200', strip: 'bg-brand-500' },
  6: { badge: 'bg-mint-50 text-mint-800 ring-mint-200', strip: 'bg-mint-500' },
};

function unitBadgeText(lessonNumber, lessonTitle) {
  if (!lessonNumber) return null;
  return lessonTitle ? `Unit ${lessonNumber} · ${lessonTitle}` : `Unit ${lessonNumber}`;
}

export default function SynonymsPracticePage() {
  const [speed, setSpeed] = useState(() => getSavedVoiceSpeed());
  const [voiceName, setVoiceName] = useState(() => getSavedVoiceName());
  const [view, setView] = useState({ type: 'home' });
  const [travelPlaylist, setTravelPlaylist] = useState(null); // { title, items }
  const [studyProgress, setStudyProgress] = useState(() => readStudyProgress());
  const lessonsQuery = usePracticeLessons();
  const wordsQuery = usePracticeWords();

  const refreshProgress = useCallback(() => {
    setStudyProgress(readStudyProgress());
  }, []);

  const launchView = useCallback((nextView) => {
    recordLastActivity({
      lessonNumber: nextView.lessonNumber ?? null,
      title: nextView.title || '',
      type: nextView.type,
    });
    setStudyProgress(readStudyProgress());
    setView(nextView);
  }, []);

  useEffect(() => () => stopSpeaking(), []);

  const handleSpeedChange = (next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  };

  const cachedWords = useMemo(() => (Array.isArray(wordsQuery.data) ? wordsQuery.data : []), [wordsQuery.data]);

  const openTravel = useCallback(
    (lessonNumber, title) => {
      const source =
        lessonNumber !== null && lessonNumber !== undefined
          ? cachedWords.filter((w) => w.lesson_number === lessonNumber)
          : cachedWords;
      const ordered = [...source].sort(
        (a, b) => (a.lesson_number || 99) - (b.lesson_number || 99) || a.word.localeCompare(b.word),
      );
      if (ordered.length === 0) return;
      setTravelPlaylist({
        title,
        items: ordered.map((w) => ({
          key: w.word_id,
          word: w.word,
          answerLabel: (w.synonyms || []).join(', '),
          answerList: w.synonyms || [],
          meaningTa: w.meaning_ta || '',
          exampleEn: w.example_sentence || '',
        })),
      });
    },
    [cachedWords],
  );

  if (lessonsQuery.isLoading) return <PageLoader label="Loading PDF Synonyms…" />;

  const lessons = lessonsQuery.data || [];
  const totalWords = lessons.reduce((acc, l) => acc + l.total_words, 0);
  const totalLearned = lessons.reduce((acc, l) => acc + l.learned_count, 0);
  const totalWeak = lessons.reduce((acc, l) => acc + l.need_practice_count, 0);
  const totalCorrect = lessons.reduce((acc, l) => acc + (l.correct_count || 0), 0);
  const totalWrong = lessons.reduce((acc, l) => acc + (l.wrong_count || 0), 0);

  return (
    <div className="space-y-4 animate-fade-up">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-start gap-3">
          {view.type !== 'home' && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                stopSpeaking();
                flushAttempts();
                refreshProgress();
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
                ? 'ஒவ்வொரு Unit-க்கும் Study, Match, Test அல்லது Type தேர்வு செய்யுங்கள்.'
                : view.type === 'study'
                  ? 'அட்டையைத் தட்டி அர்த்தம் பார்த்து, "Got It" அல்லது "Hard" அழுத்துங்கள்.'
                  : view.type === 'match'
                    ? 'இடது சொல்லை அழுத்தி, வலதில் உள்ள சரியான இணைச்சொல்லைப் பொருத்துங்கள்.'
                    : 'ஒரு செட்டில் 5 கேள்விகள் — அனைத்தும் சரியாகும் வரை மீண்டும் பயிற்சி செய்யுங்கள்.'}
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

      {totalWords === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No PDF synonyms published yet"
          description="Your teacher needs to publish vocabulary words from the PDF first."
        />
      ) : view.type === 'home' ? (
        <div className="space-y-4">
          {studyProgress.lastActivity &&
            (() => {
              const last = studyProgress.lastActivity;
              const typeLabel =
                last.type === 'study'
                  ? 'Study'
                  : last.type === 'match'
                    ? 'Match'
                    : last.type === 'test'
                      ? 'Test'
                      : 'Type Synonym';
              const resumeLesson =
                last.lessonNumber !== null && last.lessonNumber !== undefined
                  ? lessons.find((u) => u.lesson_number === last.lessonNumber)
                  : null;
              if (last.lessonNumber !== null && last.lessonNumber !== undefined && !resumeLesson) return null;
              const resumeTitle = resumeLesson
                ? `Unit ${resumeLesson.lesson_number}: ${resumeLesson.title}`
                : 'All Units';
              return (
                <Card className="flex flex-col gap-3 border-sun-200 bg-sun-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-sun-800">
                      Continue where you left off
                    </p>
                    <p className="mt-0.5 truncate text-base font-extrabold text-ink">
                      {resumeTitle} · {typeLabel}
                    </p>
                  </div>
                  {last.type === 'type' ? (
                    <Link to={`/spelling?unit=${last.lessonNumber ?? 'all'}`} className="shrink-0">
                      <Button size="sm" className="w-full sm:w-auto">
                        Continue <ChevronRight size={15} aria-hidden="true" />
                      </Button>
                    </Link>
                  ) : (
                    <Button
                      size="sm"
                      className="shrink-0"
                      onClick={() =>
                        launchView({
                          type: last.type,
                          lessonNumber: last.lessonNumber ?? null,
                          title: resumeTitle,
                          onlyWeak: false,
                          wordIds: null,
                        })
                      }
                    >
                      Continue <ChevronRight size={15} aria-hidden="true" />
                    </Button>
                  )}
                </Card>
              );
            })()}

          <Card className="border-brand-100 bg-brand-50/40 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="brand">All Units (1–6) · PDF Synonyms</Badge>
                  <ScorePill correct={totalCorrect} wrong={totalWrong} showLabels />
                </div>
                <p className="mt-1.5 text-lg font-extrabold text-ink">
                  {totalLearned} / {totalWords} words learned
                </p>
                {totalWeak > 0 && (
                  <p className="text-xs font-semibold text-amber-800">{totalWeak} word(s) marked Hard</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  onClick={() => launchView({ type: 'study', lessonNumber: null, title: 'All Units', onlyWeak: false })}
                >
                  <BookOpen size={16} aria-hidden="true" /> Study All
                </Button>
                {cachedWords.length > 0 && (
                  <Button
                    variant="secondary"
                    onClick={() => openTravel(null, 'All Units')}
                    className="border-sun-300 bg-sun-50 text-sun-900 hover:bg-sun-100"
                  >
                    <Headphones size={16} aria-hidden="true" /> Listen All (Travel)
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() => launchView({ type: 'match', lessonNumber: null, title: 'All Units' })}
                >
                  <Link2 size={16} aria-hidden="true" /> Match All
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => launchView({ type: 'test', lessonNumber: null, title: 'All Units', wordIds: null })}
                >
                  <ClipboardList size={16} aria-hidden="true" /> Test All
                </Button>
                <Link
                  to="/spelling?unit=all"
                  onClick={() => recordLastActivity({ lessonNumber: null, title: 'All Units', type: 'type' })}
                >
                  <Button variant="secondary">
                    <Keyboard size={16} aria-hidden="true" /> Type All
                  </Button>
                </Link>
                {totalWeak > 0 && (
                  <Button
                    variant="secondary"
                    onClick={() =>
                      launchView({ type: 'study', lessonNumber: null, title: 'Weak Words', onlyWeak: true })
                    }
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

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {lessons.map((unit) => {
              const pct = unit.total_words ? Math.round((unit.learned_count / unit.total_words) * 100) : 0;
              const accent = UNIT_ACCENTS[unit.lesson_number] || UNIT_ACCENTS[1];
              const uProg = getUnitProgress(studyProgress, unit.lesson_number);
              const nextStep = !uProg.studyAllDone
                ? 'study'
                : !uProg.matchDone
                  ? 'match'
                  : !uProg.testDone
                    ? 'test'
                    : !uProg.typeDone
                      ? 'type'
                      : null;
              const unitSetsTotal = Math.max(1, Math.ceil(unit.total_words / TEST_SET_SIZE));
              return (
                <Card
                  key={unit.lesson_number}
                  className="relative flex flex-col overflow-hidden p-4 transition duration-150 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift sm:p-5"
                >
                  <span className={cn('absolute inset-x-0 top-0 h-1', accent.strip)} aria-hidden="true" />
                  <div className="flex items-center justify-between gap-2 pt-0.5">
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
                  <p className="mt-0.5 text-[11px] font-semibold text-ink-muted">
                    {unit.total_words} words
                    {uProg.studySetsDone.length > 0 && (
                      <span className="ml-1.5 text-mint-700">
                        · {Math.min(uProg.studySetsDone.length, unitSetsTotal)}/{unitSetsTotal} study sets done
                      </span>
                    )}
                  </p>
                  <div className="mt-2.5 flex items-center gap-2">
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
                      variant={nextStep === 'study' ? 'primary' : 'secondary'}
                      onClick={() =>
                        launchView({
                          type: 'study',
                          lessonNumber: unit.lesson_number,
                          title: `Unit ${unit.lesson_number}: ${unit.title}`,
                          onlyWeak: false,
                        })
                      }
                    >
                      {uProg.studyAllDone ? (
                        <CheckCircle2 size={14} className="text-mint-600" aria-hidden="true" />
                      ) : (
                        <BookOpen size={14} aria-hidden="true" />
                      )}
                      1. Study
                    </Button>
                    <Button
                      size="sm"
                      variant={nextStep === 'match' ? 'primary' : 'secondary'}
                      onClick={() =>
                        launchView({
                          type: 'match',
                          lessonNumber: unit.lesson_number,
                          title: `Unit ${unit.lesson_number}: ${unit.title}`,
                        })
                      }
                    >
                      {uProg.matchDone ? (
                        <CheckCircle2 size={14} className="text-mint-600" aria-hidden="true" />
                      ) : (
                        <Link2 size={14} aria-hidden="true" />
                      )}
                      2. Match
                    </Button>
                    <Button
                      size="sm"
                      variant={nextStep === 'test' ? 'primary' : 'secondary'}
                      onClick={() =>
                        launchView({
                          type: 'test',
                          lessonNumber: unit.lesson_number,
                          title: `Unit ${unit.lesson_number}: ${unit.title}`,
                          wordIds: null,
                        })
                      }
                    >
                      {uProg.testDone ? (
                        <CheckCircle2 size={14} className="text-mint-600" aria-hidden="true" />
                      ) : (
                        <ClipboardList size={14} aria-hidden="true" />
                      )}
                      3. Test
                    </Button>
                    <Link
                      to={`/spelling?unit=${unit.lesson_number}`}
                      className="block"
                      onClick={() =>
                        recordLastActivity({
                          lessonNumber: unit.lesson_number,
                          title: `Unit ${unit.lesson_number}: ${unit.title}`,
                          type: 'type',
                        })
                      }
                    >
                      <Button size="sm" variant={nextStep === 'type' ? 'primary' : 'secondary'} className="w-full">
                        {uProg.typeDone ? (
                          <CheckCircle2 size={14} className="text-mint-600" aria-hidden="true" />
                        ) : (
                          <Keyboard size={14} aria-hidden="true" />
                        )}
                        4. Type
                      </Button>
                    </Link>
                  </div>
                  {cachedWords.length > 0 && (
                    <button
                      type="button"
                      onClick={() => openTravel(unit.lesson_number, `Unit ${unit.lesson_number}: ${unit.title}`)}
                      className="mt-2 inline-flex items-center justify-center gap-1.5 rounded-xl border border-sun-200 bg-sun-50/70 px-3 py-1.5 text-xs font-bold text-sun-900 transition hover:bg-sun-100"
                    >
                      <Headphones size={13} aria-hidden="true" /> Listen All ({unit.total_words})
                    </button>
                  )}
                  {unit.need_practice_count > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        launchView({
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
          cachedWords={cachedWords}
          speed={speed}
          onStartTest={() =>
            launchView({
              type: 'test',
              lessonNumber: view.lessonNumber,
              title: view.title,
              wordIds: null,
            })
          }
          onBack={() => {
            refreshProgress();
            setView({ type: 'home' });
          }}
        />
      ) : view.type === 'match' ? (
        <ListenAndMatch
          key={`match-${view.lessonNumber ?? 'all'}`}
          lessonNumber={view.lessonNumber}
          unitTotalWords={
            view.lessonNumber
              ? lessons.find((u) => u.lesson_number === view.lessonNumber)?.total_words || 0
              : totalWords
          }
          cachedWords={cachedWords}
          speed={speed}
        />
      ) : (
        <SynonymsTestMode
          key={`test-${view.lessonNumber ?? 'all'}-${(view.wordIds || []).join(',')}`}
          lessonNumber={view.lessonNumber}
          unitTotalWords={
            view.lessonNumber
              ? lessons.find((u) => u.lesson_number === view.lessonNumber)?.total_words || 0
              : totalWords
          }
          initialWordIds={view.wordIds}
          cachedWords={cachedWords}
          speed={speed}
          onBack={() => {
            refreshProgress();
            setView({ type: 'home' });
          }}
        />
      )}
    </div>
  );
}

function StudyFlashcards({ lessonNumber, onlyWeak, cachedWords, speed, onStartTest, onBack }) {
  const queryClient = useQueryClient();
  const invalidateStats = useInvalidatePracticeStats();
  const [initialWords] = useState(() => {
    if (cachedWords.length === 0) return null;
    let filtered =
      lessonNumber !== null && lessonNumber !== undefined
        ? cachedWords.filter((w) => w.lesson_number === lessonNumber)
        : [...cachedWords];
    if (onlyWeak) filtered = filtered.filter((w) => w.latest_status === 'need_practice');
    filtered.sort((a, b) => (a.lesson_number || 99) - (b.lesson_number || 99) || a.word.localeCompare(b.word));
    return filtered;
  });

  const [allDeckWords, setAllDeckWords] = useState(() => initialWords || []);
  const sets = chunkArray(allDeckWords, TEST_SET_SIZE);
  const [initialSetIdx] = useState(() => {
    if (!initialWords || onlyWeak) return 0;
    const count = chunkArray(initialWords, TEST_SET_SIZE).length;
    return getFirstUnfinishedSet(lessonNumber, count);
  });
  const [setIdx, setSetIdx] = useState(() => initialSetIdx);
  const [completedSets, setCompletedSets] = useState(() =>
    onlyWeak ? [] : getUnitProgress(readStudyProgress(), lessonNumber).studySetsDone,
  );
  // phase: 'learn' | 'quiz' | 'set_done' | 'all_done'
  const [phase, setPhase] = useState('learn');
  const [learnQueue, setLearnQueue] = useState(() =>
    initialWords ? chunkArray(initialWords, TEST_SET_SIZE)[initialSetIdx] || [] : [],
  );
  const [learnMasteredIds, setLearnMasteredIds] = useState(() => new Set());
  const [flipped, setFlipped] = useState(false);
  const [requeueNotice, setRequeueNotice] = useState('');

  // Quick Quiz state for the same Set of 5 words
  const [quizQueue, setQuizQueue] = useState([]);
  const [quizMasteredIds, setQuizMasteredIds] = useState(() => new Set());
  const [quizFirstMissIds, setQuizFirstMissIds] = useState(() => new Set());
  const [allRetriedIds, setAllRetriedIds] = useState(() => new Set());
  const [selectedOption, setSelectedOption] = useState(null);
  const [quizFeedback, setQuizFeedback] = useState(null);
  const [showQuizHint, setShowQuizHint] = useState(false);

  const [loading, setLoading] = useState(() => initialWords === null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (initialWords !== null) return () => {};
    let cancelled = false;
    (async () => {
      try {
        const data = await practiceService.listWords({
          lessonNumber: lessonNumber ?? undefined,
          onlyWeak,
        });
        if (cancelled) return;
        const list = Array.isArray(data) ? data : [];
        const allChunks = chunkArray(list, TEST_SET_SIZE);
        const startIdx = onlyWeak ? 0 : getFirstUnfinishedSet(lessonNumber, allChunks.length);
        setAllDeckWords(list);
        setSetIdx(startIdx);
        setPhase('learn');
        setLearnQueue(allChunks[startIdx] || []);
        setLearnMasteredIds(new Set());
        setFlipped(false);
        setRequeueNotice('');
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lessonNumber, onlyWeak, initialWords]);

  const currentSetWords = sets[setIdx] || [];
  const totalSets = sets.length;
  const poolForQuiz = cachedWords.length >= 4 ? cachedWords : allDeckWords;

  // Preload all 5 words (+ synonyms & Tamil meanings) in the current set for 0ms instant playback.
  const currentSetKey = currentSetWords.map((w) => w.word_id).join(',');
  useEffect(() => {
    if (currentSetWords.length === 0) return;
    const batch = [];
    for (const w of currentSetWords) {
      batch.push({ text: w.word, lang: 'en' });
      if (w.meaning_ta) batch.push({ text: w.meaning_ta, lang: 'ta' });
      for (const s of w.synonyms || []) batch.push({ text: s, lang: 'en' });
      if (w.synonyms?.length > 1) batch.push({ text: w.synonyms.join(', '), lang: 'en' });
      if (w.example_sentence) batch.push({ text: w.example_sentence, lang: 'en' });
      if (w.meaning_en) batch.push({ text: w.meaning_en, lang: 'en' });
    }
    preloadAudioPriority(batch);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSetKey]);

  const startQuizForCurrentSet = (setWords) => {
    const wordIds = setWords.map((w) => w.word_id);
    const qs = buildLocalTestQuestions({ words: poolForQuiz, wordIds, count: 0, forceMode: 'choose' });
    if (qs.length === 0) {
      // Fallback when fewer than 4 total words exist (cannot build 4 distinct options)
      flushAttempts().then(invalidateStats);
      setPhase(setIdx < totalSets - 1 ? 'set_done' : 'all_done');
      return;
    }
    setQuizQueue(qs);
    setQuizMasteredIds(new Set());
    setQuizFirstMissIds(new Set());
    setSelectedOption(null);
    setQuizFeedback(null);
    setShowQuizHint(false);
    setRequeueNotice('');
    setPhase('quiz');
    speakText(qs[0].speech_text, { speed });
  };

  const openSet = (nextIdx) => {
    const nextWords = sets[nextIdx] || [];
    setSetIdx(nextIdx);
    setPhase('learn');
    setLearnQueue(nextWords);
    setLearnMasteredIds(new Set());
    setFlipped(false);
    setRequeueNotice('');
    setQuizQueue([]);
    setQuizMasteredIds(new Set());
    setQuizFirstMissIds(new Set());
    setSelectedOption(null);
    setQuizFeedback(null);
  };

  const handleMarkLearn = (status) => {
    const card = learnQueue[0];
    if (!card) return;
    setAllDeckWords((prev) => prev.map((w) => (w.word_id === card.word_id ? { ...w, latest_status: status } : w)));
    queryClient.setQueryData(['practice', 'words', 'all'], (prev) =>
      Array.isArray(prev) ? prev.map((w) => (w.word_id === card.word_id ? { ...w, latest_status: status } : w)) : prev,
    );
    enqueueAttempt({
      word_id: card.word_id,
      activity_type: status === 'got_it' ? 'flashcard_got_it' : 'flashcard_need_practice',
      submitted_answer: status,
    });

    const rest = learnQueue.slice(1);
    setFlipped(false);

    if (status === 'got_it') {
      const nextMastered = new Set([...learnMasteredIds, card.word_id]);
      setLearnMasteredIds(nextMastered);
      setRequeueNotice('');
      if (rest.length === 0) {
        startQuizForCurrentSet(currentSetWords);
      } else {
        setLearnQueue(rest);
        if (getSavedAutoPlay()) speakText(rest[0].word, { speed });
        if (rest[1]) preloadAudioClip(rest[1].word);
      }
    } else {
      // Put "Need Practice" card straight back at the end of THIS Set of 5!
      setLearnQueue([...rest, { ...card, latest_status: 'need_practice' }]);
      if (rest[0] && getSavedAutoPlay()) speakText(rest[0].word, { speed });
      setRequeueNotice(`"${card.word}" added back to this set — we'll show it again until you tap Got It.`);
    }
  };

  const handleSelectQuizOption = (opt) => {
    const q = quizQueue[0];
    if (!q || quizFeedback) return;
    const res = gradeLocalTestQuestion({ question: q, selectedAnswer: opt, allWords: poolForQuiz });
    setSelectedOption(opt);
    setQuizFeedback(res);
    enqueueAttempt({
      word_id: q.word_id,
      activity_type: 'synonym_mcq',
      submitted_answer: opt,
    });
    if (res.is_correct) {
      setQuizMasteredIds((prev) => new Set([...prev, q.word_id]));
    } else {
      setQuizFirstMissIds((prev) => new Set([...prev, q.word_id]));
      setAllRetriedIds((prev) => new Set([...prev, q.word_id]));
    }
  };

  const handleNextQuizQuestion = () => {
    const q = quizQueue[0];
    if (!q || !quizFeedback) return;
    const rest = quizQueue.slice(1);
    setSelectedOption(null);
    setQuizFeedback(null);
    setShowQuizHint(false);

    if (quizFeedback.is_correct) {
      setRequeueNotice('');
      if (rest.length === 0) {
        if (!onlyWeak) {
          const updated = markStudySetDone(lessonNumber, setIdx, totalSets);
          if (updated) setCompletedSets(updated.studySetsDone);
        }
        flushAttempts().then(invalidateStats);
        setPhase(setIdx < totalSets - 1 ? 'set_done' : 'all_done');
      } else {
        setQuizQueue(rest);
        speakText(rest[0].speech_text, { speed });
      }
    } else {
      // Wrong answer comes straight back at the end of THIS Set of 5 until answered right!
      const updatedQueue = [...rest, q];
      setQuizQueue(updatedQueue);
      setRequeueNotice(`"${q.speech_text}" will come back in this set until you answer it right!`);
      speakText(updatedQueue[0].speech_text, { speed });
    }
  };

  if (loading) return <PageLoader label="Loading flashcards…" />;
  if (error) return <Alert tone="error">{error}</Alert>;
  if (allDeckWords.length === 0) {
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

  if (phase === 'set_done') {
    const nextCount = (sets[setIdx + 1] || []).length;
    const setTotal = currentSetWords.length;
    const retriedWords = currentSetWords.filter((w) => quizFirstMissIds.has(w.word_id));
    const firstTryCount = Math.max(0, setTotal - retriedWords.length);
    return (
      <Card className="mx-auto max-w-xl p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-50 text-mint-700">
          <CheckCircle2 size={30} aria-hidden="true" />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <Badge tone="mint">
            Set {setIdx + 1} of {totalSets} Mastered
          </Badge>
        </div>
        <h2 className="mt-3 text-2xl font-extrabold text-ink">All {setTotal} words mastered!</h2>
        <p className="font-tamil mt-1 text-sm text-ink-soft">அருமை! இந்த செட்டில் உள்ள எல்லா சொற்களையும் சரியாக முடித்தீர்கள்.</p>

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
              {retriedWords.map((w) => (
                <li
                  key={w.word_id}
                  className="flex items-start justify-between gap-2 rounded-xl bg-white/90 px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-extrabold text-ink">
                      {w.word}
                      {w.synonyms?.length > 0 && (
                        <span className="font-semibold text-mint-700"> → {w.synonyms[0]}</span>
                      )}
                    </p>
                    {w.meaning_ta && <p className="font-tamil mt-0.5 text-brand-800">{w.meaning_ta}</p>}
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(w.word, { speed })}
                    className="shrink-0 rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                    aria-label={`Listen to ${w.word}`}
                  >
                    <Volume2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={() => openSet(setIdx + 1)} className="bg-mint-600 hover:bg-mint-700">
            Next {nextCount} words <ChevronRight size={18} aria-hidden="true" />
          </Button>
          <Button size="lg" variant="secondary" onClick={() => openSet(setIdx)}>
            <RotateCcw size={16} aria-hidden="true" /> Repeat this set
          </Button>
        </div>
      </Card>
    );
  }

  if (phase === 'all_done') {
    const totalCount = allDeckWords.length;
    const retriedCount = [...allRetriedIds].filter((id) => allDeckWords.some((w) => w.word_id === id)).length;
    const firstTryAll = Math.max(0, totalCount - retriedCount);
    return (
      <Card className="mx-auto max-w-xl p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-50 text-mint-700">
          <CheckCircle2 size={30} aria-hidden="true" />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          <Badge tone="mint">All {totalSets} Sets Complete</Badge>
        </div>
        <h2 className="mt-3 text-2xl font-extrabold text-ink">Great job! You mastered all {totalCount} words.</h2>
        <p className="font-tamil mt-1 text-sm text-ink-soft">
          எல்லா செட்களையும் வெற்றிகரமாக முடித்துவிட்டீர்கள். இப்போது Test Mode முயற்சிக்கலாம்!
        </p>
        <div className="mt-5 grid grid-cols-2 gap-3 text-left">
          <div className="rounded-2xl border border-mint-200 bg-mint-50/70 px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-mint-800">Mastered</p>
            <p className="mt-0.5 text-2xl font-extrabold text-mint-900">
              {totalCount}/{totalCount}
            </p>
          </div>
          <div className="rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-brand-800">Got right first try</p>
            <p className="mt-0.5 text-2xl font-extrabold text-brand-900">
              {firstTryAll}/{totalCount}
            </p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Button size="lg" onClick={onStartTest}>
            <ClipboardList size={18} aria-hidden="true" /> Start Test Mode
          </Button>
          <Button
            size="lg"
            variant="secondary"
            onClick={() => {
              setAllRetriedIds(new Set());
              openSet(0);
            }}
          >
            <RotateCcw size={16} aria-hidden="true" /> Study Again
          </Button>
        </div>
      </Card>
    );
  }

  // ==================== PHASE 2: QUICK QUIZ FOR THIS SET OF 5 ====================
  if (phase === 'quiz') {
    const q = quizQueue[0];
    if (!q) return null;
    const unitLabel = unitBadgeText(q.lesson_number, q.lesson_title);
    const pct = currentSetWords.length ? Math.round((quizMasteredIds.size / currentSetWords.length) * 100) : 0;
    const toRetryCount = [...quizFirstMissIds].filter((id) => !quizMasteredIds.has(id)).length;

    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-muted">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">
              Set {setIdx + 1} / {totalSets} · {allDeckWords.length} total
            </Badge>
            <Badge tone="mint">
              Step 2: Quick Quiz · {quizMasteredIds.size}/{currentSetWords.length} mastered
            </Badge>
          </div>
          {toRetryCount > 0 && <Badge tone="sun">To retry: {toRetryCount}</Badge>}
        </div>

        <ProgressBar value={pct} tone="mint" label="Quick quiz mastery progress" />

        {requeueNotice && !quizFeedback && (
          <p className="rounded-xl border border-sun-200 bg-sun-50 px-3.5 py-2 text-xs font-bold text-sun-800">
            {requeueNotice}
          </p>
        )}

        <Card className="p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {unitLabel ? <Badge tone="brand">{unitLabel}</Badge> : <span />}
            <span className="text-xs font-bold text-ink-muted">{quizQueue.length} left in this set</span>
          </div>

          <p className="mt-4 text-xs font-bold text-ink-muted">Choose the correct synonym:</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2 className="text-3xl font-extrabold tracking-tight text-brand-800 sm:text-4xl">{q.speech_text}</h2>
            <TamilReadHint word={q.speech_text} className="text-lg sm:text-xl" />
            <Button size="sm" onClick={() => speakText(q.speech_text, { speed })}>
              <Volume2 size={16} aria-hidden="true" /> Listen
            </Button>
            <Button size="sm" variant="secondary" onClick={() => speakText(q.speech_text, { slow: true })}>
              Very Slow
            </Button>
            {(q.hint_meaning_ta || q.word_obj?.meaning_ta) && !quizFeedback && (
              <Button size="sm" variant="secondary" onClick={() => setShowQuizHint((h) => !h)}>
                <Lightbulb size={15} aria-hidden="true" /> Hint (தமிழ்)
              </Button>
            )}
          </div>

          {(showQuizHint || quizFeedback) && (
            <div className="mt-3">
              <VocabImageCard word={q.speech_text} size="sm" />
            </div>
          )}

          {showQuizHint && (q.hint_meaning_ta || q.word_obj?.meaning_ta) && !quizFeedback && (
            <p className="font-tamil mt-3 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-sm font-semibold text-sun-800">
              தமிழ் குறிப்பு: {q.hint_meaning_ta || q.word_obj?.meaning_ta}
            </p>
          )}

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {q.options.map((opt, i) => {
              const letter = ['A', 'B', 'C', 'D'][i];
              const isSelected = selectedOption === opt;
              const isRight = quizFeedback && opt.toLowerCase() === quizFeedback.correct_answer.toLowerCase();
              const isWrongPick = quizFeedback && isSelected && !quizFeedback.is_correct;
              return (
                <div
                  key={opt}
                  className={cn(
                    'flex items-center gap-2 rounded-xl border-2 px-3 py-3 transition',
                    isRight
                      ? 'border-mint-500 bg-mint-50 text-mint-900'
                      : isWrongPick
                        ? 'border-rose-400 bg-rose-50 text-rose-900'
                        : isSelected
                          ? 'border-brand-500 bg-brand-50 text-brand-900'
                          : 'border-line bg-white hover:border-brand-300',
                  )}
                >
                  <button
                    type="button"
                    disabled={Boolean(quizFeedback)}
                    onClick={() => handleSelectQuizOption(opt)}
                    className="flex flex-1 items-center gap-3 text-left text-sm font-bold disabled:cursor-default sm:text-base"
                  >
                    <span
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold',
                        isRight
                          ? 'bg-mint-600 text-white'
                          : isWrongPick
                            ? 'bg-rose-600 text-white'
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
                  >
                    <Volume2 size={16} />
                  </button>
                </div>
              );
            })}
          </div>

          {quizFeedback && (
            <div
              className={cn(
                'mt-4 space-y-2 rounded-2xl border p-4',
                quizFeedback.is_correct ? 'border-mint-200 bg-mint-50' : 'border-rose-200 bg-rose-50',
              )}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2 text-sm font-extrabold text-ink sm:text-base">
                  {quizFeedback.is_correct ? (
                    <CheckCircle2 size={20} className="shrink-0 text-mint-700" aria-hidden="true" />
                  ) : (
                    <XCircle size={20} className="shrink-0 text-rose-700" aria-hidden="true" />
                  )}
                  <span>
                    {quizFeedback.is_correct
                      ? `Correct! ${quizFeedback.word} = ${quizFeedback.correct_answer}`
                      : `Wrong! Correct answer: ${quizFeedback.correct_answer}`}
                  </span>
                </div>
                <Button size="sm" onClick={handleNextQuizQuestion} className="shrink-0">
                  {quizFeedback.is_correct && quizQueue.length === 1
                    ? setIdx < totalSets - 1
                      ? 'Finish set'
                      : 'Finish all'
                    : 'Next'}
                </Button>
              </div>
              {!quizFeedback.is_correct && (
                <p className="text-xs font-bold text-amber-800">
                  This word will come back in this set until you answer it right!
                </p>
              )}
              {!quizFeedback.is_correct && quizFeedback.selected_option_note && (
                <p className="text-xs font-semibold text-rose-800">{quizFeedback.selected_option_note}</p>
              )}
              <div className="grid gap-1 text-xs text-ink-soft sm:grid-cols-2">
                <p>
                  <strong>Meaning:</strong> {quizFeedback.meaning_en}
                </p>
                {quizFeedback.meaning_ta && (
                  <p className="font-tamil font-semibold text-brand-800">
                    <strong>தமிழ்:</strong> {quizFeedback.meaning_ta}
                  </p>
                )}
              </div>
              {quizFeedback.example_sentence && (
                <div className="text-xs text-ink-soft">
                  <p>
                    <strong>Example:</strong> {quizFeedback.example_sentence}
                  </p>
                  {quizFeedback.example_sentence_ta && (
                    <p className="font-tamil mt-0.5 font-medium text-brand-800">{quizFeedback.example_sentence_ta}</p>
                  )}
                </div>
              )}
            </div>
          )}
        </Card>
      </div>
    );
  }

  const renderSetPicker = () => {
    if (onlyWeak || totalSets <= 1) return null;
    return (
      <div className="flex flex-wrap items-center gap-1.5" aria-label="Jump to set">
        {sets.map((s, i) => {
          const isDone = completedSets.includes(i);
          const isCurrent = i === setIdx;
          return (
            <button
              key={`set-chip-${i}`}
              type="button"
              onClick={() => openSet(i)}
              className={cn(
                'inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-bold transition',
                isCurrent
                  ? 'border-brand-500 bg-brand-600 text-white'
                  : isDone
                    ? 'border-mint-200 bg-mint-50 text-mint-800 hover:border-mint-300'
                    : 'border-line bg-white text-ink-soft hover:border-brand-300',
              )}
            >
              Set {i + 1}
              {isDone && <CheckCircle2 size={12} aria-hidden="true" />}
              <span className="sr-only"> ({s.length} words)</span>
            </button>
          );
        })}
      </div>
    );
  };

  // ==================== PHASE 1: LEARN (5 FLASHCARDS) ====================
  const card = learnQueue[0];
  if (!card) return null;
  const unitLabel = unitBadgeText(card.lesson_number, card.lesson_title);

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      {renderSetPicker()}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-muted">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brand">
            Set {setIdx + 1} / {totalSets} · {allDeckWords.length} total
          </Badge>
          <span>
            Step 1: Learn · {learnMasteredIds.size}/{currentSetWords.length} Got It
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {card.latest_status === 'got_it' && <Badge tone="mint">Got It</Badge>}
          {card.latest_status === 'need_practice' && <Badge tone="sun">Marked Hard</Badge>}
        </div>
      </div>

      {requeueNotice && (
        <p className="rounded-xl border border-sun-200 bg-sun-50 px-3.5 py-2 text-xs font-bold text-sun-800">
          {requeueNotice}
        </p>
      )}

      <ProgressBar
        value={currentSetWords.length ? Math.round((learnMasteredIds.size / currentSetWords.length) * 100) : 0}
        tone="brand"
        label="Set flashcard progress"
      />

      <Card
        className={cn(
          'min-h-[270px] cursor-pointer p-6 transition sm:p-8',
          flipped ? 'border-brand-300 bg-brand-50/30' : 'border-line bg-white hover:border-brand-200',
        )}
        onClick={() => {
          const next = !flipped;
          setFlipped(next);
          if (next && getSavedAutoPlay() && card.synonyms?.length) {
            speakAnswerThenTamil(card.synonyms.join(', '), card.meaning_ta, { speed });
          }
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const next = !flipped;
            setFlipped(next);
            if (next && getSavedAutoPlay() && card.synonyms?.length) {
              speakAnswerThenTamil(card.synonyms.join(', '), card.meaning_ta, { speed });
            }
          }
        }}
        aria-label={flipped ? 'Flashcard back showing meaning' : 'Tap to flip flashcard and see meaning'}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          {unitLabel ? <Badge tone="brand">{unitLabel}</Badge> : <span />}
          <span className="text-xs font-bold text-ink-muted">
            {flipped ? 'Back · Meaning' : `Front · ${learnQueue.length} left in set`}
          </span>
        </div>

        <div className="mt-5 text-center">
          <VocabImageCard word={card.word} caption={flipped ? card.meaning_en : undefined} />
          <div className="flex flex-wrap items-baseline justify-center gap-2">
            <h2 className="text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">{card.word}</h2>
            <TamilReadHint word={card.word} className="text-lg sm:text-2xl" />
          </div>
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
            {card.synonyms?.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-extrabold uppercase tracking-wide text-ink-soft">Synonyms:</p>
                <div className="flex flex-wrap gap-2">
                  {card.synonyms.map((syn) => {
                    const synTa = getTamilPronunciation(syn);
                    return (
                      <button
                        key={syn}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          speakText(syn, { speed });
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-mint-200 bg-mint-50 px-3 py-1.5 text-sm font-extrabold text-mint-800 transition hover:border-mint-400 hover:bg-mint-100 sm:text-base"
                        aria-label={`Hear synonym ${syn}`}
                        title={`Hear ${syn}`}
                      >
                        <span>{syn}</span>
                        {synTa && <span className="font-tamil text-xs font-semibold text-mint-700">({synTa})</span>}
                        <Volume2 size={15} className="shrink-0 text-mint-700" aria-hidden="true" />
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
            <p className="text-ink">
              <strong className="text-ink-soft">Meaning:</strong> {card.meaning_en}
            </p>
            {card.meaning_ta && (
              <div className="flex items-center justify-between gap-2">
                <p className="font-tamil font-semibold text-brand-700">
                  <strong>தமிழ்:</strong> {card.meaning_ta}
                </p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakTamil(card.meaning_ta, { speed });
                  }}
                  className="shrink-0 rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                  aria-label="Hear Tamil meaning"
                  title="Hear Tamil meaning"
                >
                  <Volume2 size={16} />
                </button>
              </div>
            )}
            {card.example_sentence && (
              <div className="flex items-start justify-between gap-2 pt-1 text-sm text-ink-soft">
                <div>
                  <p>
                    <strong>Example:</strong> {card.example_sentence}
                  </p>
                  {card.example_sentence_ta && (
                    <p className="font-tamil mt-0.5 text-xs font-medium text-brand-800">{card.example_sentence_ta}</p>
                  )}
                </div>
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

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-ink-muted">
          After all {currentSetWords.length} cards, you’ll get a quick quiz on this set.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            onClick={() => handleMarkLearn('need_practice')}
            className="border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
          >
            <RotateCcw size={15} aria-hidden="true" /> Hard
          </Button>
          <Button onClick={() => handleMarkLearn('got_it')} className="bg-mint-600 hover:bg-mint-700">
            <ThumbsUp size={15} aria-hidden="true" /> Got It
          </Button>
        </div>
      </div>
    </div>
  );
}

function SynonymsTestMode({ lessonNumber, unitTotalWords = 0, initialWordIds, cachedWords, speed, onBack }) {
  const invalidateStats = useInvalidatePracticeStats();
  const [selectedCount, setSelectedCount] = useState(5);
  const [testTitle, setTestTitle] = useState('');
  const [allSets, setAllSets] = useState([]);
  const [batchIdx, setBatchIdx] = useState(0);
  const [activeQuestions, setActiveQuestions] = useState([]);
  const [isRepeatRound, setIsRepeatRound] = useState(false);
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [showHint, setShowHint] = useState(false);
  const [result, setResult] = useState(null);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionWrong, setSessionWrong] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const submitMutation = useSubmitSynonymTest();
  const speedRef = useRef(speed);
  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  // Eagerly preload current + next Test Mode question word AND all 4 options into RAM!
  const testPreloadKey = activeQuestions
    .slice(idx, idx + 2)
    .map((x) => `${x.word_id}:${(x.options || []).join('|')}`)
    .join('||');
  useEffect(() => {
    if (!activeQuestions.length) return;
    const priorityItems = [];
    for (const qItem of activeQuestions.slice(idx, idx + 2)) {
      if (qItem.speech_text) priorityItems.push({ text: qItem.speech_text, lang: 'en' });
      for (const opt of qItem.options || []) {
        priorityItems.push({ text: opt, lang: 'en' });
      }
      if (qItem.hint_meaning_ta) priorityItems.push({ text: qItem.hint_meaning_ta, lang: 'ta' });
    }
    preloadAudioPriority(priorityItems);
    // Remaining questions in this set load gently right behind
    const bgItems = [];
    for (const qItem of activeQuestions.slice(idx + 2)) {
      if (qItem.speech_text) bgItems.push({ text: qItem.speech_text, lang: 'en' });
      for (const opt of qItem.options || []) bgItems.push({ text: opt, lang: 'en' });
    }
    if (bgItems.length) preloadAudioBatch(bgItems);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [testPreloadKey]);

  const startTest = useCallback(
    async ({ count, wordIds } = {}) => {
      setError('');
      setResult(null);
      setAnswers({});
      setShowHint(false);
      setIdx(0);
      setIsRepeatRound(false);
      const chosenCount = count ?? selectedCount;

      if (cachedWords.length >= 4) {
        const localQs = buildLocalTestQuestions({
          words: cachedWords,
          lessonNumber: wordIds ? undefined : (lessonNumber ?? undefined),
          count: chosenCount,
          wordIds: wordIds ?? undefined,
        });
        if (localQs.length > 0) {
          const sets = chunkArray(localQs, TEST_SET_SIZE);
          setTestTitle(lessonNumber ? `Unit ${lessonNumber}` : 'All Units');
          setAllSets(sets);
          setBatchIdx(0);
          setActiveQuestions(sets[0] || []);
          if (sets[0]?.[0]) speakText(sets[0][0].speech_text, { speed: speedRef.current });
          return;
        }
      }

      setLoading(true);
      try {
        const data = await practiceService.buildSynonymTest({
          lessonNumber: wordIds ? undefined : (lessonNumber ?? undefined),
          count: chosenCount,
          wordIds: wordIds ?? undefined,
        });
        const sets = chunkArray(data.questions || [], TEST_SET_SIZE);
        setTestTitle(data.title || '');
        setAllSets(sets);
        setBatchIdx(0);
        setActiveQuestions(sets[0] || []);
        if (sets[0]?.[0]) speakText(sets[0][0].speech_text, { speed: speedRef.current });
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [lessonNumber, selectedCount, cachedWords],
  );

  useEffect(() => {
    if (initialWordIds && initialWordIds.length > 0) {
      let cancelled = false;
      (async () => {
        setLoading(true);
        try {
          const data = await practiceService.buildSynonymTest({ count: 0, wordIds: initialWordIds });
          if (cancelled) return;
          const sets = chunkArray(data.questions || [], TEST_SET_SIZE);
          setTestTitle(data.title || '');
          setAllSets(sets);
          setBatchIdx(0);
          setActiveQuestions(sets[0] || []);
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
    if (activeQuestions.length === 0) return;
    setError('');
    const allLocal = activeQuestions.every((q) => Boolean(q.word_obj));
    if (allLocal) {
      const results = activeQuestions.map((q) =>
        gradeLocalTestQuestion({ question: q, selectedAnswer: answers[q.word_id] || '', allWords: cachedWords }),
      );
      const score = results.filter((r) => r.is_correct).length;
      const total = results.length;
      const wrongIds = [...new Set(results.filter((r) => !r.is_correct).map((r) => r.word_id))];
      setSessionCorrect((c) => c + score);
      setSessionWrong((w) => w + (total - score));
      setResult({
        score,
        total,
        percentage: total ? Math.round((score / total) * 1000) / 10 : 0,
        results,
        wrong_word_ids: wrongIds,
      });
      if (wrongIds.length === 0) {
        markUnitActivityDone(lessonNumber, 'test');
      }
      results.forEach((r) =>
        enqueueAttempt({
          word_id: r.word_id,
          activity_type: r.mode === 'choose' ? 'synonym_mcq' : 'meaning_mcq',
          submitted_answer: r.selected_answer || '',
        }),
      );
      flushAttempts().then(invalidateStats);
      return;
    }

    try {
      const payload = activeQuestions.map((q) => ({
        word_id: q.word_id,
        mode: q.mode,
        selected_answer: answers[q.word_id] || '',
      }));
      const res = await submitMutation.mutateAsync(payload);
      setSessionCorrect((c) => c + (res.score || 0));
      setSessionWrong((w) => w + Math.max(0, (res.total || 0) - (res.score || 0)));
      if ((res.wrong_word_ids || []).length === 0) {
        markUnitActivityDone(lessonNumber, 'test');
      }
      setResult(res);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  const handleRepeatWrong = () => {
    if (!result) return;
    const wrongSet = new Set(result.wrong_word_ids);
    const wrongQs = activeQuestions.filter((q) => wrongSet.has(q.word_id));
    setResult(null);
    setAnswers({});
    setShowHint(false);
    setIdx(0);
    setIsRepeatRound(true);
    setActiveQuestions(wrongQs);
    if (wrongQs[0]) speakText(wrongQs[0].speech_text, { speed: speedRef.current });
  };

  const handleNextSet = () => {
    const nextIdx = batchIdx + 1;
    const nextQs = allSets[nextIdx] || [];
    setBatchIdx(nextIdx);
    setResult(null);
    setAnswers({});
    setShowHint(false);
    setIdx(0);
    setIsRepeatRound(false);
    setActiveQuestions(nextQs);
    if (nextQs[0]) speakText(nextQs[0].speech_text, { speed: speedRef.current });
  };

  if (loading) return <PageLoader label="Preparing your test…" />;

  if (result) {
    const allCorrect = result.wrong_word_ids.length === 0;
    const hasMoreSets = batchIdx < allSets.length - 1;
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Card className="p-6 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge tone={allCorrect ? 'mint' : 'sun'}>
              {allSets.length > 1 ? `Set ${batchIdx + 1} of ${allSets.length} Result` : 'Test Result'}
            </Badge>
            <ScorePill correct={sessionCorrect} wrong={sessionWrong} showLabels />
          </div>
          <h2 className="mt-3 text-3xl font-extrabold text-ink">
            {result.score} / {result.total} ({Math.round(result.percentage)}%)
          </h2>
          <p className="font-tamil mt-1 text-sm text-ink-soft">
            {allCorrect
              ? hasMoreSets
                ? 'அருமை! இந்த 5 கேள்விகளும் சரி. அடுத்த செட் திறக்கப்பட்டது!'
                : 'மிகச் சிறப்பு! எல்லா கேள்விகளுக்கும் சரியான பதில் அளித்தீர்கள்.'
              : 'தவறான சொற்களை அனைத்தையும் சரியாகச் சொல்லும் வரை அடுத்த செட்டிற்கு செல்ல முடியாது.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {!allCorrect ? (
              <Button onClick={handleRepeatWrong}>
                <RotateCcw size={16} aria-hidden="true" /> Repeat wrong words ({result.wrong_word_ids.length})
              </Button>
            ) : hasMoreSets ? (
              <Button onClick={handleNextSet} className="bg-mint-600 hover:bg-mint-700">
                Next 5 questions <ChevronRight size={16} aria-hidden="true" />
              </Button>
            ) : (
              <Button onClick={() => startTest({ count: selectedCount })}>New Test</Button>
            )}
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
                {r.mode === 'choose' && (
                  <p>
                    <strong>Meaning:</strong> {r.meaning_en}
                  </p>
                )}
                {r.meaning_ta && (
                  <p className="font-tamil text-brand-800">
                    <strong>தமிழ்:</strong> {r.meaning_ta}
                  </p>
                )}
              </div>
              {r.example_sentence && (
                <div className="mt-1.5 text-xs text-ink-soft">
                  <p>
                    <strong>Example:</strong> {r.example_sentence}
                  </p>
                  {r.example_sentence_ta && (
                    <p className="font-tamil mt-0.5 font-medium text-brand-800">{r.example_sentence_ta}</p>
                  )}
                </div>
              )}
            </Card>
          ))}
        </div>
      </div>
    );
  }

  if (activeQuestions.length === 0) {
    return (
      <Card className="mx-auto max-w-xl p-6 text-center sm:p-8">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          <ClipboardList size={24} aria-hidden="true" />
        </div>
        <h2 className="mt-3 text-xl font-extrabold text-ink">Choose how many questions</h2>
        <p className="mt-1 text-sm text-ink-soft">
          Questions come in sets of 5. Repeat missed words until all 5 are right before moving on.
          {unitTotalWords > 0 && <span className="font-bold text-brand-700"> ({unitTotalWords} total words)</span>}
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
            { value: 0, label: unitTotalWords > 0 ? `All (${unitTotalWords})` : 'All Words' },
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

  const q = activeQuestions[idx];
  const total = activeQuestions.length;
  const totalAvailable = unitTotalWords || allSets.reduce((sum, s) => sum + s.length, 0);
  const answeredCount = activeQuestions.filter((item) => Boolean(answers[item.word_id])).length;
  const unitLabel = unitBadgeText(q.lesson_number, q.lesson_title);
  const hintTa = q.hint_meaning_ta || q.word_obj?.meaning_ta || '';

  return (
    <Card className="mx-auto max-w-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {allSets.length > 1 && (
            <Badge tone="neutral">
              Set {batchIdx + 1} / {allSets.length}
            </Badge>
          )}
          {isRepeatRound && <Badge tone="sun">Repeat wrong words</Badge>}
          <Badge tone="neutral">
            Question {idx + 1} / {total}
          </Badge>
          {totalAvailable > 0 && (
            <Badge tone="brand">
              {total} of {totalAvailable} total
            </Badge>
          )}
          {unitLabel && <Badge tone="brand">{unitLabel}</Badge>}
        </div>
        <div className="flex items-center gap-2">
          <ScorePill correct={sessionCorrect} wrong={sessionWrong} showLabels />
          <span className="text-xs font-bold text-ink-muted" title={testTitle}>
            {answeredCount}/{total}
          </span>
        </div>
      </div>

      <ProgressBar value={Math.round(((idx + 1) / total) * 100)} tone="brand" className="mt-3" label="Test progress" />

      <p className="mt-4 text-xs font-bold text-ink-muted">
        {q.mode === 'choose' ? 'Choose the correct synonym:' : 'Choose the correct meaning:'}
      </p>

      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h2 className="text-3xl font-extrabold tracking-tight text-brand-700 sm:text-4xl">{q.speech_text}</h2>
        <TamilReadHint word={q.speech_text} className="text-lg sm:text-xl" />
        <Button size="sm" onClick={() => speakText(q.speech_text, { speed })}>
          <Volume2 size={16} aria-hidden="true" /> Listen
        </Button>
        <Button size="sm" variant="secondary" onClick={() => speakText(q.speech_text, { slow: true })}>
          Very Slow
        </Button>
        {hintTa && (
          <Button size="sm" variant="secondary" onClick={() => setShowHint((h) => !h)}>
            <Lightbulb size={15} aria-hidden="true" /> Hint (தமிழ்)
          </Button>
        )}
      </div>

      {showHint && (
        <div className="mt-3">
          <VocabImageCard word={q.speech_text} size="sm" />
        </div>
      )}

      {showHint && hintTa && (
        <p className="font-tamil mt-3 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-sm font-semibold text-sun-800">
          தமிழ் குறிப்பு: {hintTa}
        </p>
      )}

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
            setShowHint(false);
            setIdx(nextIdx);
            speakText(activeQuestions[nextIdx].speech_text, { speed });
          }}
        >
          <ChevronLeft size={16} aria-hidden="true" /> Previous
        </Button>

        {idx < total - 1 ? (
          <Button
            onClick={() => {
              const nextIdx = Math.min(total - 1, idx + 1);
              setShowHint(false);
              setIdx(nextIdx);
              speakText(activeQuestions[nextIdx].speech_text, { speed });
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

function ListenAndMatch({ lessonNumber, unitTotalWords = 0, cachedWords, speed }) {
  const invalidateStats = useInvalidatePracticeStats();
  const [initialRound] = useState(() =>
    cachedWords.length >= 4 ? buildLocalMatchRound({ words: cachedWords, lessonNumber }) : null,
  );
  const [round, setRound] = useState(() => initialRound);
  const [seenIds, setSeenIds] = useState(() => (initialRound ? initialRound.words.map((w) => w.id) : []));
  const [loading, setLoading] = useState(() => initialRound === null);
  const [error, setError] = useState('');
  const [activeWordId, setActiveWordId] = useState(null);
  const [showHints, setShowHints] = useState(false);
  const [matchedWordIds, setMatchedWordIds] = useState(() => new Set());
  const [matchedSynonyms, setMatchedSynonyms] = useState(() => new Set());
  const [matchedResults, setMatchedResults] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionWrong, setSessionWrong] = useState(0);
  const [checkingPair, setCheckingPair] = useState(false);
  const checkMutation = useCheckMatch();

  // Eagerly preload all visible Match round words + synonyms into RAM!
  const matchPreloadKey = round
    ? `${(round.words || []).map((w) => w.word).join('|')}::${(round.options || round.synonyms || []).map((o) => (typeof o === 'string' ? o : o?.text || o?.synonym || '')).join('|')}`
    : '';
  useEffect(() => {
    if (!round) return;
    const items = [];
    for (const w of round.words || []) {
      if (typeof w?.word === 'string' && w.word) items.push({ text: w.word, lang: 'en' });
    }
    for (const opt of round.options || round.synonyms || []) {
      const label = typeof opt === 'string' ? opt : opt?.text || opt?.synonym;
      if (typeof label === 'string' && label) items.push({ text: label, lang: 'en' });
    }
    preloadAudioPriority(items);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchPreloadKey]);

  const loadRound = useCallback(
    async (excludeIds = []) => {
      setError('');
      setActiveWordId(null);
      setShowHints(false);
      setMatchedWordIds(new Set());
      setMatchedSynonyms(new Set());
      setMatchedResults([]);
      setFeedback(null);

      if (cachedWords.length >= 4) {
        const localRound = buildLocalMatchRound({ words: cachedWords, lessonNumber, excludeIds });
        if (localRound) {
          setRound(localRound);
          setSeenIds((prev) => [...new Set([...prev, ...localRound.words.map((w) => w.id)])]);
          setLoading(false);
          return;
        }
      }

      setLoading(true);
      try {
        const data = await practiceService.getMatchRound({
          lessonNumber: lessonNumber ?? undefined,
          excludeIds,
        });
        setRound(data);
        setSeenIds((prev) => [...new Set([...prev, ...(data.words || []).map((w) => w.id)])]);
      } catch (err) {
        setError(getErrorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [lessonNumber, cachedWords],
  );

  useEffect(() => {
    if (initialRound !== null) return () => {};
    let cancelled = false;
    (async () => {
      try {
        const data = await practiceService.getMatchRound({ lessonNumber: lessonNumber ?? undefined });
        if (cancelled) return;
        setError('');
        setActiveWordId(null);
        setShowHints(false);
        setMatchedWordIds(new Set());
        setMatchedSynonyms(new Set());
        setMatchedResults([]);
        setFeedback(null);
        setRound(data);
        setSeenIds((data.words || []).map((w) => w.id));
      } catch (err) {
        if (!cancelled) setError(getErrorMessage(err));
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [lessonNumber, initialRound]);

  const handleSelectWord = (item) => {
    if (checkingPair || matchedWordIds.has(item.id)) return;
    speakText(item.word, { speed });
    setActiveWordId(item.id);
    setFeedback(null);
  };

  const handleSelectSynonym = async (synonym) => {
    if (checkingPair || !activeWordId || matchedSynonyms.has(synonym)) return;
    speakText(synonym, { speed });
    const wordItem = round?.words.find((w) => w.id === activeWordId);

    // 0ms instant local verification when cached words exist
    if (wordItem?.word_obj) {
      const wObj = wordItem.word_obj;
      const validLower = new Set((wObj.synonyms || []).map((s) => (s || '').trim().toLowerCase()).filter(Boolean));
      const primary = primarySynonym(wObj);
      validLower.add(primary.toLowerCase());
      const isCorrect = validLower.has(synonym.trim().toLowerCase());

      enqueueAttempt({
        word_id: wObj.word_id,
        activity_type: 'synonym_match',
        submitted_answer: synonym,
      });

      if (isCorrect) {
        const pair = {
          word_id: wObj.word_id,
          word: wObj.word,
          lesson_number: wObj.lesson_number,
          lesson_title: wObj.lesson_title,
          selected_synonym: synonym,
          correct_synonym: primary,
          is_correct: true,
          meaning_en: wObj.meaning_en,
          meaning_ta: wObj.meaning_ta,
          synonyms: wObj.synonyms || [],
          example_sentence: wObj.example_sentence,
          example_sentence_ta: wObj.example_sentence_ta,
        };
        const nextSize = matchedWordIds.size + 1;
        setSessionCorrect((c) => c + 1);
        setMatchedWordIds((prev) => new Set([...prev, activeWordId]));
        setMatchedSynonyms((prev) => new Set([...prev, synonym]));
        setMatchedResults((prev) => [...prev, pair]);
        setFeedback({ tone: 'success', text: `Matched! ${pair.word} = ${pair.correct_synonym}`, pair });
        if (nextSize === round.words.length) {
          markUnitActivityDone(lessonNumber, 'match');
          flushAttempts().then(invalidateStats);
        }
      } else {
        setSessionWrong((w) => w + 1);
        setFeedback({ tone: 'error', text: 'Nahhh! Try again' });
      }
      setActiveWordId(null);
      return;
    }

    // Fallback server verification
    setCheckingPair(true);
    setError('');
    try {
      const res = await checkMutation.mutateAsync([{ word_id: activeWordId, synonym }]);
      const pair = res.results?.[0];
      if (pair?.is_correct) {
        const nextSize = matchedWordIds.size + 1;
        setSessionCorrect((c) => c + 1);
        setMatchedWordIds((prev) => new Set([...prev, activeWordId]));
        setMatchedSynonyms((prev) => new Set([...prev, synonym]));
        setMatchedResults((prev) => [...prev, pair]);
        setFeedback({ tone: 'success', text: `Matched! ${pair.word} = ${pair.correct_synonym}`, pair });
        if (nextSize === round.words.length) {
          markUnitActivityDone(lessonNumber, 'match');
        }
      } else {
        setSessionWrong((w) => w + 1);
        setFeedback({ tone: 'error', text: 'Nahhh! Try again' });
      }
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActiveWordId(null);
      setCheckingPair(false);
    }
  };

  if (loading) return <PageLoader label="Preparing 5 words to match…" />;
  if (error && !round) return <Alert tone="error">{error}</Alert>;
  if (!round) return null;

  const totalPairs = round.words.length;
  const matchedCount = matchedWordIds.size;
  const allMatched = totalPairs > 0 && matchedCount === totalPairs;
  const hasAnyHint = round.words.some((w) => Boolean(w.hint_meaning_ta || w.word_obj?.meaning_ta));
  const activeWordItem = activeWordId ? round.words.find((w) => w.id === activeWordId) : null;
  const activeHintTa = activeWordItem ? activeWordItem.hint_meaning_ta || activeWordItem.word_obj?.meaning_ta : '';

  return (
    <Card className="mx-auto max-w-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-ink">
          1. Tap a word → 2. Tap its synonym
          <span className="font-tamil ml-2 text-xs font-medium text-ink-soft">· இடது சொல்லை அழுத்தி வலதில் பொருத்துக</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <ScorePill correct={sessionCorrect} wrong={sessionWrong} showLabels />
          <Badge tone={allMatched ? 'mint' : 'brand'}>
            {matchedCount} / {totalPairs} matched
          </Badge>
          {unitTotalWords > 0 && (
            <Badge tone="neutral">
              {totalPairs} pairs · {unitTotalWords} total words
            </Badge>
          )}
        </div>
      </div>

      {!allMatched && hasAnyHint && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setShowHints((h) => !h)}>
            <Lightbulb size={15} aria-hidden="true" /> Hint (தமிழ்)
          </Button>
          {showHints && activeHintTa && (
            <span className="font-tamil rounded-xl border border-sun-200 bg-sun-50 px-3 py-1.5 text-xs font-semibold text-sun-800">
              {activeWordItem.word}: {activeHintTa}
            </span>
          )}
          {showHints && !activeHintTa && (
            <span className="text-xs font-semibold text-sun-800">Tamil hints shown below each word</span>
          )}
        </div>
      )}

      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}

      {feedback && !allMatched && (
        <div
          className={cn(
            'mt-3 rounded-xl border px-4 py-2.5 text-sm font-extrabold',
            feedback.tone === 'success'
              ? 'border-mint-200 bg-mint-50 text-mint-800'
              : 'border-rose-200 bg-rose-50 text-rose-700',
          )}
        >
          {feedback.tone === 'success' ? (
            <div>
              <span>✓ {feedback.text}</span>
              {feedback.pair?.meaning_ta && (
                <span className="font-tamil ml-2 text-xs font-semibold text-mint-900">
                  ({feedback.pair.meaning_ta})
                </span>
              )}
            </div>
          ) : (
            <span>{feedback.text}</span>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="space-y-2.5">
          {round.words.map((item) => {
            const selected = activeWordId === item.id;
            const isMatched = matchedWordIds.has(item.id);
            const itemHintTa = item.hint_meaning_ta || item.word_obj?.meaning_ta;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isMatched || checkingPair}
                onClick={() => handleSelectWord(item)}
                className={cn(
                  'flex min-h-[54px] w-full items-center justify-between gap-2 rounded-xl border-2 px-3.5 py-2.5 text-left text-base font-bold transition',
                  isMatched
                    ? 'cursor-not-allowed border-mint-200 bg-mint-50/60 text-mint-800/70'
                    : selected
                      ? 'border-brand-500 bg-brand-50 text-brand-900'
                      : 'border-line bg-white text-ink hover:border-brand-300',
                )}
              >
                <span className="flex flex-col items-start gap-0.5">
                  <span className="flex items-center gap-2">
                    <Volume2
                      size={17}
                      className={cn('shrink-0', isMatched ? 'text-mint-500' : 'text-brand-600')}
                      aria-hidden="true"
                    />
                    <span className={cn(isMatched && 'line-through')}>{item.word}</span>
                    {!isMatched && getTamilPronunciation(item.word) && (
                      <span className="font-tamil text-xs font-semibold text-ink-soft">
                        ({getTamilPronunciation(item.word)})
                      </span>
                    )}
                    {item.lesson_number && (
                      <span className="rounded bg-brand-50 px-1.5 py-0.5 text-[10px] font-bold text-brand-700">
                        U{item.lesson_number}
                      </span>
                    )}
                  </span>
                  {showHints && !isMatched && itemHintTa && (
                    <span className="font-tamil pl-6 text-[11px] font-semibold text-sun-800">{itemHintTa}</span>
                  )}
                </span>
                {isMatched && <CheckCircle2 size={17} className="shrink-0 text-mint-600" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5">
          {round.synonyms.map((item) => {
            const isMatched = matchedSynonyms.has(item.synonym);
            return (
              <div
                key={item.synonym}
                className={cn(
                  'flex min-h-[54px] items-center gap-2 rounded-xl border-2 px-3 py-2.5 transition',
                  isMatched
                    ? 'border-mint-200 bg-mint-50/60 text-mint-800/70'
                    : activeWordId
                      ? 'border-line bg-white hover:border-brand-400 hover:bg-brand-50'
                      : 'border-line bg-paper',
                )}
              >
                <button
                  type="button"
                  disabled={!activeWordId || isMatched || checkingPair}
                  onClick={() => handleSelectSynonym(item.synonym)}
                  className={cn(
                    'flex-1 text-left text-base font-semibold disabled:cursor-not-allowed',
                    isMatched ? 'text-mint-800/70 line-through' : 'text-ink disabled:text-ink-soft',
                  )}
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

      {allMatched ? (
        <div className="mt-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-mint-200 bg-mint-50 px-4 py-3">
            <span className="text-base font-extrabold text-mint-900">All {totalPairs} pairs matched! Great job!</span>
            <Button size="sm" onClick={() => loadRound(seenIds)}>
              Next 5 words
            </Button>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {matchedResults.map((r) => (
              <div key={r.word_id} className="rounded-xl border border-mint-200 bg-mint-50/50 p-3">
                <div className="flex items-center justify-between gap-2 text-sm font-extrabold text-ink">
                  <span>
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
                {r.meaning_ta && <p className="font-tamil mt-1 text-xs text-brand-800">{r.meaning_ta}</p>}
                {r.example_sentence && (
                  <div className="mt-1 text-xs text-ink-soft">
                    <p>{r.example_sentence}</p>
                    {r.example_sentence_ta && (
                      <p className="font-tamil mt-0.5 text-brand-800">{r.example_sentence_ta}</p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <Button size="sm" variant="secondary" onClick={() => loadRound(seenIds)}>
            <RotateCcw size={15} aria-hidden="true" /> New 5 words
          </Button>
        </div>
      )}
    </Card>
  );
}
