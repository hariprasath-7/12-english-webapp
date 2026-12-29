import { useCallback, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowLeft,
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Headphones,
  Lightbulb,
  Link2,
  RotateCcw,
  Sparkles,
  ThumbsUp,
  Volume2,
  XCircle,
} from 'lucide-react';

import { useAntonymSets, useAntonymWords, useInvalidateAntonymStats } from '../../features/antonyms/hooks';
import { Alert, Badge, Button, Card, EmptyState, PageLoader, ProgressBar } from '../../components/ui';
import ScorePill from '../../components/ScorePill';
import VoiceControls from '../../components/VoiceControls';
import TravelAudioPlayer from '../../components/TravelAudioPlayer';
import {
  getSavedAutoPlay,
  getSavedVoiceName,
  getSavedVoiceSpeed,
  preloadAudioBatch,
  preloadAudioClip,
  preloadAudioPriority,
  setSavedVoiceSpeed,
  speakAnswerThenTamil,
  speakSequence,
  speakTamil,
  speakText,
  stopSpeaking,
} from '../../utils/tts';
import {
  buildAntonymMatchRound,
  buildAntonymMcqQuestions,
  enqueueAntonymAttempt,
  flushAntonymAttempts,
  gradeAntonymQuestion,
  isCorrectOpposite,
  markAntonymSetActivityDone,
  readAntonymProgress,
  recordAntonymActivity,
} from '../../utils/antonymSync';
import { getTamilPronunciation } from '../../utils/pronunciationTa';
import VocabImageCard from '../../components/VocabImageCard';
import { cn } from '../../utils/cn';

function TamilReadHint({ word, className }) {
  const ta = getTamilPronunciation(word);
  if (!ta) return null;
  return <span className={cn('font-tamil font-bold text-ink-soft', className)}>({ta})</span>;
}

const SET_ACCENTS = ['bg-brand-500', 'bg-mint-500', 'bg-sun-400', 'bg-rose-500'];

export default function AntonymsPracticePage() {
  const [speed, setSpeed] = useState(() => getSavedVoiceSpeed());
  const [voiceName, setVoiceName] = useState(() => getSavedVoiceName());
  const [view, setView] = useState({ type: 'home' });
  const [travelOpen, setTravelOpen] = useState(false);
  const [progress, setProgress] = useState(() => readAntonymProgress());

  const setsQuery = useAntonymSets();
  const wordsQuery = useAntonymWords();

  useEffect(() => () => stopSpeaking(), []);

  const refreshProgress = useCallback(() => {
    setProgress(readAntonymProgress());
  }, []);

  const launchView = useCallback((nextView) => {
    recordAntonymActivity({ setNumber: nextView.setNumber ?? null, type: nextView.type });
    setProgress(readAntonymProgress());
    setView(nextView);
  }, []);

  const handleSpeedChange = (next) => {
    setSpeed(next);
    setSavedVoiceSpeed(next);
  };

  if (setsQuery.isLoading || wordsQuery.isLoading) {
    return <PageLoader label="Loading Antonyms (Opposites)…" />;
  }

  const sets = setsQuery.data || [];
  const allWords = Array.isArray(wordsQuery.data) ? wordsQuery.data : [];
  const totalWords = allWords.length;
  const totalLearned = sets.reduce((acc, s) => acc + s.learned_count, 0);
  const totalWeak = sets.reduce((acc, s) => acc + s.need_practice_count, 0);
  const totalCorrect = sets.reduce((acc, s) => acc + (s.correct_count || 0), 0);
  const totalWrong = sets.reduce((acc, s) => acc + (s.wrong_count || 0), 0);

  const selectedWords =
    view.type === 'home'
      ? []
      : view.onlyWeak
        ? allWords.filter((w) => w.latest_status === 'need_practice')
        : view.setNumber
          ? allWords.filter((w) => w.set_number === view.setNumber)
          : allWords;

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
                flushAntonymAttempts();
                refreshProgress();
                setView({ type: 'home' });
              }}
              className="mt-0.5 shrink-0"
            >
              <ArrowLeft size={16} aria-hidden="true" /> Sets
            </Button>
          )}
          <div>
            <h1 className="text-xl font-extrabold tracking-tight text-ink sm:text-2xl">
              {view.type === 'home'
                ? 'Antonyms / Opposites (PDF)'
                : view.type === 'study'
                  ? `Study · ${view.title}`
                  : view.type === 'match'
                    ? `Match Opposites · ${view.title}`
                    : `Test · ${view.title}`}
            </h1>
            <p className="font-tamil mt-0.5 text-xs text-ink-soft">
              {view.type === 'home'
                ? 'எதிர்ச்சொற்கள் — 5 சொற்களாக எளிதாக கற்று, பொருத்தி, டெஸ்ட் எழுதுங்கள்!'
                : view.type === 'study'
                  ? 'அட்டையைத் தட்டி எதிர்ச்சொல், தமிழ் அர்த்தம், மற்றும் சிறிய கதை வாக்கியத்தைப் பாருங்கள்.'
                  : view.type === 'match'
                    ? 'இடது சொல்லை அழுத்தி, வலதில் உள்ள சரியான எதிர்ச்சொல்லைப் பொருத்துங்கள்.'
                    : 'சரியான எதிர்ச்சொல்லைத் தேர்வு செய்யுங்கள் — Hint (தமிழ்) உதவியைப் பயன்படுத்தலாம்!'}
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

      {travelOpen && (
        <TravelAudioPlayer
          title="All Antonyms"
          items={allWords.map((w) => ({
            key: w.antonym_id,
            word: w.word,
            answerLabel: w.antonym_display,
            answerList: [w.antonym_display],
            meaningTa: w.meaning_ta && w.antonym_meaning_ta ? `${w.meaning_ta}` : w.meaning_ta || '',
            exampleEn: w.example_sentence || '',
          }))}
          speed={speed}
          voiceName={voiceName}
          onClose={() => setTravelOpen(false)}
        />
      )}

      {totalWords === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title="No PDF antonyms published yet"
          description="Ask your teacher to run the PDF antonyms seed script first."
        />
      ) : view.type === 'home' ? (
        <div className="space-y-4">
          {progress.lastActivity &&
            (() => {
              const last = progress.lastActivity;
              const label = last.type === 'study' ? 'Study' : last.type === 'match' ? 'Match' : 'Test';
              const resumeTitle = last.setNumber ? `Set ${last.setNumber}` : 'All Sets';
              return (
                <Card className="flex flex-col gap-3 border-sun-200 bg-sun-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="text-[11px] font-extrabold uppercase tracking-wide text-sun-800">
                      Continue where you left off
                    </p>
                    <p className="mt-0.5 truncate text-base font-extrabold text-ink">
                      {resumeTitle} · {label}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    className="shrink-0"
                    onClick={() =>
                      launchView({
                        type: last.type,
                        setNumber: last.setNumber ?? 1,
                        title: resumeTitle,
                        onlyWeak: false,
                      })
                    }
                  >
                    Continue <ChevronRight size={15} aria-hidden="true" />
                  </Button>
                </Card>
              );
            })()}

          <Card className="border-brand-100 bg-brand-50/40 p-4 sm:p-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="brand">PDF 4–6 Antonyms · {sets.length} Sets of 5</Badge>
                  <ScorePill correct={totalCorrect} wrong={totalWrong} showLabels />
                </div>
                <p className="mt-1.5 text-lg font-extrabold text-ink">
                  {totalLearned} / {totalWords} opposites learned
                </p>
                {totalWeak > 0 && (
                  <p className="text-xs font-semibold text-amber-800">{totalWeak} word(s) marked Hard</p>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => launchView({ type: 'study', setNumber: 1, title: 'Set 1', onlyWeak: false })}>
                  <BookOpen size={16} aria-hidden="true" /> Start Set 1
                </Button>
                <Button
                  variant="secondary"
                  onClick={() => setTravelOpen(true)}
                  className="border-sun-300 bg-sun-50 text-sun-900 hover:bg-sun-100"
                >
                  <Headphones size={16} aria-hidden="true" /> Listen All (Travel)
                </Button>
                {totalWeak > 0 && (
                  <Button
                    variant="secondary"
                    onClick={() => launchView({ type: 'study', setNumber: null, title: 'Weak Words', onlyWeak: true })}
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
              label="Overall antonyms learned"
            />
          </Card>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {sets.map((s) => {
              const pct = s.total_words ? Math.round((s.learned_count / s.total_words) * 100) : 0;
              const strip = SET_ACCENTS[(s.set_number - 1) % SET_ACCENTS.length];
              const sProg = progress.sets?.[String(s.set_number)] || {};
              const nextStep = !sProg.studyDone
                ? 'study'
                : !sProg.matchDone
                  ? 'match'
                  : !sProg.testDone
                    ? 'test'
                    : null;
              const previewWords = allWords
                .filter((w) => w.set_number === s.set_number)
                .map((w) => w.word)
                .slice(0, 3)
                .join(', ');

              return (
                <Card
                  key={s.set_number}
                  className="relative flex flex-col overflow-hidden p-4 transition duration-150 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift sm:p-5"
                >
                  <span className={cn('absolute inset-x-0 top-0 h-1', strip)} aria-hidden="true" />
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="inline-flex h-7 items-center rounded-lg bg-brand-50 px-2.5 text-[11px] font-extrabold text-brand-700 ring-1 ring-brand-200">
                      Set {s.set_number} · {s.total_words} pairs
                    </span>
                    <ScorePill correct={s.correct_count || 0} wrong={s.wrong_count || 0} />
                  </div>
                  <p className="mt-2.5 truncate text-sm font-bold text-ink">{previewWords}…</p>
                  <div className="mt-2.5 flex items-center gap-2">
                    <ProgressBar
                      value={pct}
                      tone={s.need_practice_count > 0 ? 'sun' : 'mint'}
                      className="flex-1"
                      label={`Progress for Set ${s.set_number}`}
                    />
                    <span className="text-[11px] font-bold text-ink-muted">
                      {s.learned_count}/{s.total_words}
                    </span>
                  </div>
                  <div className="mt-4 grid grid-cols-3 gap-1.5 pt-1">
                    <Button
                      size="sm"
                      variant={nextStep === 'study' ? 'primary' : 'secondary'}
                      onClick={() =>
                        launchView({
                          type: 'study',
                          setNumber: s.set_number,
                          title: `Set ${s.set_number}`,
                          onlyWeak: false,
                        })
                      }
                      className="px-2 text-xs"
                    >
                      {sProg.studyDone ? (
                        <CheckCircle2 size={13} className="text-mint-600" aria-hidden="true" />
                      ) : (
                        <BookOpen size={13} aria-hidden="true" />
                      )}
                      1. Study
                    </Button>
                    <Button
                      size="sm"
                      variant={nextStep === 'match' ? 'primary' : 'secondary'}
                      onClick={() =>
                        launchView({
                          type: 'match',
                          setNumber: s.set_number,
                          title: `Set ${s.set_number}`,
                        })
                      }
                      className="px-2 text-xs"
                    >
                      {sProg.matchDone ? (
                        <CheckCircle2 size={13} className="text-mint-600" aria-hidden="true" />
                      ) : (
                        <Link2 size={13} aria-hidden="true" />
                      )}
                      2. Match
                    </Button>
                    <Button
                      size="sm"
                      variant={nextStep === 'test' ? 'primary' : 'secondary'}
                      onClick={() =>
                        launchView({
                          type: 'test',
                          setNumber: s.set_number,
                          title: `Set ${s.set_number}`,
                        })
                      }
                      className="px-2 text-xs"
                    >
                      {sProg.testDone ? (
                        <CheckCircle2 size={13} className="text-mint-600" aria-hidden="true" />
                      ) : (
                        <ClipboardList size={13} aria-hidden="true" />
                      )}
                      3. Test
                    </Button>
                  </div>
                </Card>
              );
            })}
          </div>
        </div>
      ) : view.type === 'study' ? (
        <AntonymStudyFlow
          key={`ant-study-${view.setNumber ?? 'weak'}`}
          setNumber={view.setNumber}
          onlyWeak={view.onlyWeak}
          setWords={selectedWords}
          allWords={allWords}
          totalWordsCount={totalWords}
          speed={speed}
          onGoMatch={() =>
            launchView({
              type: 'match',
              setNumber: view.setNumber || 1,
              title: view.setNumber ? `Set ${view.setNumber}` : 'Set 1',
            })
          }
          onBack={() => {
            refreshProgress();
            setView({ type: 'home' });
          }}
        />
      ) : view.type === 'match' ? (
        <AntonymMatchGame
          key={`ant-match-${view.setNumber}`}
          setNumber={view.setNumber}
          setWords={selectedWords}
          totalWordsCount={totalWords}
          speed={speed}
          onGoTest={() => launchView({ type: 'test', setNumber: view.setNumber, title: `Set ${view.setNumber}` })}
        />
      ) : (
        <AntonymTestMode
          key={`ant-test-${view.setNumber}`}
          setNumber={view.setNumber}
          setWords={selectedWords}
          allWords={allWords}
          totalWordsCount={totalWords}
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

function AntonymStudyFlow({ setNumber, onlyWeak, setWords, allWords, totalWordsCount, speed, onGoMatch, onBack }) {
  const queryClient = useQueryClient();
  const invalidateStats = useInvalidateAntonymStats();
  const [phase, setPhase] = useState('learn'); // 'learn' | 'quiz' | 'done'
  const [learnQueue, setLearnQueue] = useState(() => setWords);
  const [learnMastered, setLearnMastered] = useState(() => new Set());
  const [flipped, setFlipped] = useState(false);
  const [notice, setNotice] = useState('');

  // Quick Quiz state
  const [quizQueue, setQuizQueue] = useState([]);
  const [quizMastered, setQuizMastered] = useState(() => new Set());
  const [quizFirstMiss, setQuizFirstMiss] = useState(() => new Set());
  const [selectedOpt, setSelectedOpt] = useState(null);
  const [quizFeedback, setQuizFeedback] = useState(null);
  const [showHint, setShowHint] = useState(false);

  // Preload all 5 words, opposites, examples, and Tamil meanings in this set for 0ms instant playback.
  useEffect(() => {
    if (!Array.isArray(setWords) || setWords.length === 0) return;
    const batch = [];
    for (const w of setWords) {
      batch.push({ text: w.word, lang: 'en' });
      if (w.antonym_display) batch.push({ text: w.antonym_display, lang: 'en' });
      if (w.meaning_ta) batch.push({ text: w.meaning_ta, lang: 'ta' });
      if (w.antonym_meaning_ta) batch.push({ text: w.antonym_meaning_ta, lang: 'ta' });
      if (w.example_sentence) batch.push({ text: w.example_sentence, lang: 'en' });
    }
    preloadAudioPriority(batch);
  }, [setWords]);

  if (setWords.length === 0) {
    return (
      <EmptyState
        icon={CheckCircle2}
        title="No weak opposites left!"
        description="You have marked every word as Got It."
        action={<Button onClick={onBack}>Back to Sets</Button>}
      />
    );
  }

  const startQuickQuiz = () => {
    const qs = buildAntonymMcqQuestions({ allWords, setWords });
    setQuizQueue(qs);
    setQuizMastered(new Set());
    setQuizFirstMiss(new Set());
    setSelectedOpt(null);
    setQuizFeedback(null);
    setShowHint(false);
    setNotice('');
    setPhase('quiz');
    if (qs[0]) speakText(qs[0].word, { speed });
  };

  const handleMarkLearn = (status) => {
    const card = learnQueue[0];
    if (!card) return;
    queryClient.setQueryData(['antonyms', 'words', 'all'], (prev) =>
      Array.isArray(prev)
        ? prev.map((w) => (w.antonym_id === card.antonym_id ? { ...w, latest_status: status } : w))
        : prev,
    );
    enqueueAntonymAttempt({
      antonym_id: card.antonym_id,
      activity_type: status === 'got_it' ? 'flashcard_got_it' : 'flashcard_need_practice',
      submitted_answer: status,
    });
    const rest = learnQueue.slice(1);
    setFlipped(false);
    if (status === 'got_it') {
      setLearnMastered((prev) => new Set([...prev, card.antonym_id]));
      setNotice('');
      if (rest.length === 0) {
        startQuickQuiz();
      } else {
        setLearnQueue(rest);
        if (getSavedAutoPlay()) speakText(rest[0].word, { speed });
        if (rest[1]) preloadAudioClip(rest[1].word);
      }
    } else {
      setLearnQueue([...rest, { ...card, latest_status: 'need_practice' }]);
      if (rest[0] && getSavedAutoPlay()) speakText(rest[0].word, { speed });
      setNotice(`"${card.word}" added back — we'll show it again until you tap Got It!`);
    }
  };

  const handleSelectQuizOpt = (opt) => {
    const q = quizQueue[0];
    if (!q || quizFeedback) return;
    const res = gradeAntonymQuestion({ question: q, selectedAnswer: opt, allWords });
    setSelectedOpt(opt);
    setQuizFeedback(res);
    enqueueAntonymAttempt({
      antonym_id: q.antonym_id,
      activity_type: 'antonym_mcq',
      submitted_answer: opt,
    });
    if (res.is_correct) {
      setQuizMastered((prev) => new Set([...prev, q.antonym_id]));
    } else {
      setQuizFirstMiss((prev) => new Set([...prev, q.antonym_id]));
    }
  };

  const handleNextQuiz = () => {
    const q = quizQueue[0];
    if (!q || !quizFeedback) return;
    const rest = quizQueue.slice(1);
    setSelectedOpt(null);
    setQuizFeedback(null);
    setShowHint(false);
    if (quizFeedback.is_correct) {
      setNotice('');
      if (rest.length === 0) {
        if (!onlyWeak && setNumber) markAntonymSetActivityDone(setNumber, 'study');
        flushAntonymAttempts().then(invalidateStats);
        setPhase('done');
      } else {
        setQuizQueue(rest);
        speakText(rest[0].word, { speed });
      }
    } else {
      const updated = [...rest, q];
      setQuizQueue(updated);
      setNotice(`"${q.word}" will come back in this set until you pick the right opposite!`);
      speakText(updated[0].word, { speed });
    }
  };

  if (phase === 'done') {
    const total = setWords.length;
    const retried = setWords.filter((w) => quizFirstMiss.has(w.antonym_id));
    const firstTry = Math.max(0, total - retried.length);
    return (
      <Card className="mx-auto max-w-xl p-6 text-center sm:p-8">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-50 text-mint-700">
          <CheckCircle2 size={30} aria-hidden="true" />
        </div>
        <div className="mt-3 flex justify-center">
          <Badge tone="mint">{setNumber ? `Set ${setNumber} Mastered` : 'Weak Words Mastered'}</Badge>
        </div>
        <h2 className="mt-3 text-2xl font-extrabold text-ink">All {total} opposites mastered!</h2>
        <p className="font-tamil mt-1 text-sm text-ink-soft">
          அருமை! இந்த செட்டில் உள்ள எல்லா எதிர்ச்சொற்களையும் சரியாகக் கற்றுவிட்டீர்கள்.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-3 text-left">
          <div className="rounded-2xl border border-mint-200 bg-mint-50/70 px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-mint-800">Mastered</p>
            <p className="mt-0.5 text-2xl font-extrabold text-mint-900">
              {total}/{total}
            </p>
          </div>
          <div className="rounded-2xl border border-brand-200 bg-brand-50/70 px-4 py-3">
            <p className="text-[11px] font-bold uppercase tracking-wide text-brand-800">Got right first try</p>
            <p className="mt-0.5 text-2xl font-extrabold text-brand-900">
              {firstTry}/{total}
            </p>
          </div>
        </div>

        {retried.length > 0 && (
          <div className="mt-4 rounded-2xl border border-sun-200 bg-sun-50/70 p-4 text-left">
            <p className="text-xs font-extrabold text-sun-900">
              Words you retried ({retried.length}) — keep them in mind!
            </p>
            <ul className="mt-2 space-y-2">
              {retried.map((w) => (
                <li
                  key={w.antonym_id}
                  className="flex items-start justify-between gap-2 rounded-xl bg-white/90 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-extrabold text-ink">
                      {w.word} <span className="text-rose-600">↔ {w.antonym_display}</span>
                    </p>
                    {(w.meaning_ta || w.antonym_meaning_ta) && (
                      <p className="font-tamil mt-0.5 text-brand-800">
                        {w.meaning_ta} ↔ {w.antonym_meaning_ta}
                      </p>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      speakSequence(
                        [
                          { text: w.word, lang: 'en' },
                          { text: w.antonym_display, lang: 'en' },
                        ],
                        { speed },
                      )
                    }
                    className="shrink-0 rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                    aria-label={`Listen to ${w.word} and opposite`}
                  >
                    <Volume2 size={15} />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-6 flex flex-wrap justify-center gap-3">
          {!onlyWeak && setNumber && (
            <Button size="lg" onClick={onGoMatch} className="bg-mint-600 hover:bg-mint-700">
              Next: 2. Match <ChevronRight size={18} aria-hidden="true" />
            </Button>
          )}
          <Button size="lg" variant="secondary" onClick={onBack}>
            Back to Sets
          </Button>
        </div>
      </Card>
    );
  }

  // ---- Phase 2: Quick Quiz ----
  if (phase === 'quiz') {
    const q = quizQueue[0];
    if (!q) return null;
    const toRetryCount = [...quizFirstMiss].filter((id) => !quizMastered.has(id)).length;
    const pct = setWords.length ? Math.round((quizMastered.size / setWords.length) * 100) : 0;

    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-muted">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="brand">
              {setNumber ? `Set ${setNumber}` : 'Weak Words'} · {totalWordsCount} total
            </Badge>
            <Badge tone="mint">
              Step 2: Quick Quiz · {quizMastered.size}/{setWords.length} mastered
            </Badge>
          </div>
          {toRetryCount > 0 && <Badge tone="sun">To retry: {toRetryCount}</Badge>}
        </div>

        <ProgressBar value={pct} tone="mint" label="Quick quiz progress" />

        {notice && !quizFeedback && (
          <p className="rounded-xl border border-sun-200 bg-sun-50 px-3.5 py-2 text-xs font-bold text-sun-800">
            {notice}
          </p>
        )}

        <Card className="p-5 sm:p-6">
          <p className="text-xs font-bold text-ink-muted">Choose the correct OPPOSITE (எதிர்ச்சொல்):</p>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            <h2 className="text-3xl font-extrabold tracking-tight text-brand-800 sm:text-4xl">{q.word}</h2>
            <TamilReadHint word={q.word} className="text-lg sm:text-xl" />
            <Button size="sm" onClick={() => speakText(q.word, { speed })}>
              <Volume2 size={16} aria-hidden="true" /> Listen
            </Button>
            <Button size="sm" variant="secondary" onClick={() => speakText(q.word, { slow: true })}>
              Very Slow
            </Button>
            {q.hint_meaning_ta && !quizFeedback && (
              <Button size="sm" variant="secondary" onClick={() => setShowHint((h) => !h)}>
                <Lightbulb size={15} aria-hidden="true" /> Hint (தமிழ்)
              </Button>
            )}
          </div>

          {(showHint || quizFeedback) && (
            <div className="mt-3">
              <VocabImageCard word={q.word} size="sm" />
            </div>
          )}

          {showHint && q.hint_meaning_ta && !quizFeedback && (
            <p className="font-tamil mt-3 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-sm font-semibold text-sun-800">
              தமிழ் குறிப்பு: {q.hint_meaning_ta} (இதன் எதிர்ச்சொல்லைத் தேர்ந்தெடுங்கள்!)
            </p>
          )}

          <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
            {q.options.map((opt, i) => {
              const letter = ['A', 'B', 'C', 'D'][i];
              const isSelected = selectedOpt === opt;
              const isRight = quizFeedback && isCorrectOpposite(q.word_obj, opt);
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
                    onClick={() => handleSelectQuizOpt(opt)}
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
                      ? `Correct! ${quizFeedback.word} ↔ ${quizFeedback.correct_answer}`
                      : `Wrong! Opposite: ${quizFeedback.correct_answer}`}
                  </span>
                </div>
                <Button size="sm" onClick={handleNextQuiz} className="shrink-0">
                  {quizFeedback.is_correct && quizQueue.length === 1 ? 'Finish set' : 'Next'}
                </Button>
              </div>
              {!quizFeedback.is_correct && (
                <p className="text-xs font-bold text-amber-800">
                  This word will come back in this set until you pick the right opposite!
                </p>
              )}
              {!quizFeedback.is_correct && quizFeedback.selected_option_note && (
                <p className="text-xs font-semibold text-rose-800">{quizFeedback.selected_option_note}</p>
              )}
              <div className="grid gap-1 text-xs text-ink-soft sm:grid-cols-2">
                <p>
                  <strong>{quizFeedback.word}:</strong> {quizFeedback.word_obj.meaning_en}
                  {quizFeedback.word_obj.meaning_ta && (
                    <span className="font-tamil ml-1 font-semibold text-brand-800">
                      ({quizFeedback.word_obj.meaning_ta})
                    </span>
                  )}
                </p>
                <p>
                  <strong>{quizFeedback.correct_answer}:</strong> {quizFeedback.word_obj.antonym_meaning_en}
                  {quizFeedback.word_obj.antonym_meaning_ta && (
                    <span className="font-tamil ml-1 font-semibold text-rose-700">
                      ({quizFeedback.word_obj.antonym_meaning_ta})
                    </span>
                  )}
                </p>
              </div>
              {quizFeedback.word_obj.prefix_tip && (
                <p className="inline-flex items-center gap-1.5 rounded-lg bg-sun-100 px-2.5 py-1 text-xs font-bold text-sun-900">
                  <Sparkles size={13} aria-hidden="true" /> Prefix Trick: {quizFeedback.word_obj.prefix_tip}
                </p>
              )}
            </div>
          )}
        </Card>
      </div>
    );
  }

  // ---- Phase 1: Learn Flip Cards ----
  const card = learnQueue[0];
  if (!card) return null;

  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-ink-muted">
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="brand">
            {setNumber ? `Set ${setNumber}` : 'Weak Words'} · {totalWordsCount} total
          </Badge>
          <span>
            Step 1: Learn · {learnMastered.size}/{setWords.length} Got It
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {card.lesson_number && <Badge tone="neutral">Unit {card.lesson_number}</Badge>}
          {card.latest_status === 'got_it' && <Badge tone="mint">Got It</Badge>}
          {card.latest_status === 'need_practice' && <Badge tone="sun">Marked Hard</Badge>}
        </div>
      </div>

      {notice && (
        <p className="rounded-xl border border-sun-200 bg-sun-50 px-3.5 py-2 text-xs font-bold text-sun-800">
          {notice}
        </p>
      )}

      <ProgressBar
        value={setWords.length ? Math.round((learnMastered.size / setWords.length) * 100) : 0}
        tone="brand"
        label="Set flashcard progress"
      />

      <Card
        className={cn(
          'min-h-[290px] cursor-pointer p-6 transition sm:p-8',
          flipped ? 'border-rose-200 bg-rose-50/20' : 'border-line bg-white hover:border-brand-200',
        )}
        onClick={() => {
          const next = !flipped;
          setFlipped(next);
          if (next && getSavedAutoPlay() && card.antonym_display) {
            speakAnswerThenTamil(
              card.antonym_display.replace(/\s*\/\s*/g, ' or '),
              card.antonym_meaning_ta || card.meaning_ta,
              { speed },
            );
          }
        }}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            const next = !flipped;
            setFlipped(next);
            if (next && getSavedAutoPlay() && card.antonym_display) {
              speakAnswerThenTamil(
                card.antonym_display.replace(/\s*\/\s*/g, ' or '),
                card.antonym_meaning_ta || card.meaning_ta,
                { speed },
              );
            }
          }
        }}
        aria-label={flipped ? 'Flashcard back showing opposite' : 'Tap to flip flashcard and see opposite'}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Badge tone="brand">{flipped ? 'Opposite Pair (எதிர்ச்சொல்)' : 'Word'}</Badge>
          <span className="text-xs font-bold text-ink-muted">
            {flipped ? 'Back · Opposite' : `Front · ${learnQueue.length} left in set`}
          </span>
        </div>

        {!flipped ? (
          <div className="mt-6 text-center">
            <VocabImageCard word={card.word} />
            <div className="flex flex-wrap items-baseline justify-center gap-2">
              <h2 className="text-4xl font-extrabold tracking-tight text-ink sm:text-5xl">{card.word}</h2>
              <TamilReadHint word={card.word} className="text-xl sm:text-2xl" />
            </div>
            {card.meaning_ta && (
              <div className="mt-2 inline-flex items-center gap-1.5">
                <p className="font-tamil text-lg font-bold text-brand-700">{card.meaning_ta}</p>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakTamil(card.meaning_ta, { speed });
                  }}
                  className="rounded-lg p-1 text-brand-700 hover:bg-brand-50"
                  aria-label="Hear Tamil meaning"
                  title="Hear Tamil meaning"
                >
                  <Volume2 size={16} />
                </button>
              </div>
            )}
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
            <div className="mt-7 rounded-2xl border border-dashed border-brand-200 bg-paper px-4 py-4">
              <p className="text-sm font-bold text-brand-700">Tap card to see the OPPOSITE!</p>
              <p className="font-tamil mt-0.5 text-xs text-ink-soft">எதிர்ச்சொல்லைப் பார்க்க அட்டையைத் தட்டவும்</p>
            </div>
          </div>
        ) : (
          <div className="mt-5 space-y-4">
            <VocabImageCard word={card.word} caption={`${card.word} ↔ ${card.antonym_display}`} />
            {/* Side-by-side kid-friendly Word ↔ Opposite contrast */}
            <div className="grid items-center gap-3 sm:grid-cols-[1fr_auto_1fr]">
              <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4 text-center">
                <p className="text-2xl font-extrabold text-brand-900">
                  {card.word} <TamilReadHint word={card.word} className="text-sm font-bold text-brand-700" />
                </p>
                {card.meaning_ta && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakTamil(card.meaning_ta, { speed });
                    }}
                    className="font-tamil mt-1 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-sm font-bold text-brand-700 hover:bg-brand-100"
                    aria-label="Hear Tamil meaning"
                  >
                    {card.meaning_ta} <Volume2 size={13} aria-hidden="true" />
                  </button>
                )}
                <p className="mt-1 text-xs text-ink-soft">{card.meaning_en}</p>
              </div>
              <div className="flex justify-center">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-sun-400 text-ink shadow-sm">
                  <ArrowLeftRight size={18} aria-hidden="true" />
                </span>
              </div>
              <div className="rounded-2xl border border-rose-200 bg-rose-50/80 p-4 text-center">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakText(card.antonym_display, { speed });
                  }}
                  className="inline-flex items-center gap-1.5 text-2xl font-extrabold text-rose-700 hover:underline"
                  aria-label={`Listen to opposite ${card.antonym_display}`}
                >
                  {card.antonym_display} <Volume2 size={17} aria-hidden="true" />
                </button>
                {card.antonym_meaning_ta && (
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      speakTamil(card.antonym_meaning_ta, { speed });
                    }}
                    className="font-tamil mt-1 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-sm font-bold text-rose-700 hover:bg-rose-100"
                    aria-label="Hear Tamil opposite meaning"
                  >
                    {card.antonym_meaning_ta} <Volume2 size={13} aria-hidden="true" />
                  </button>
                )}
                {card.antonym_meaning_en && <p className="mt-1 text-xs text-ink-soft">{card.antonym_meaning_en}</p>}
              </div>
            </div>

            {card.prefix_tip && (
              <div className="flex items-center gap-2 rounded-xl border border-sun-200 bg-sun-50 px-3.5 py-2 text-xs font-extrabold text-sun-900 sm:text-sm">
                <Sparkles size={16} className="shrink-0 text-sun-600" aria-hidden="true" />
                <span>Prefix Trick: {card.prefix_tip}</span>
              </div>
            )}

            {card.example_sentence && (
              <div className="flex items-start justify-between gap-2 rounded-2xl bg-white p-3.5 text-sm shadow-sm">
                <div>
                  <p className="font-semibold text-ink">
                    <span className="text-ink-muted">Story: </span>
                    {card.example_sentence}
                  </p>
                  {card.example_sentence_ta && (
                    <p className="font-tamil mt-1 text-xs font-medium text-brand-800">{card.example_sentence_ta}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    speakText(card.example_sentence, { speed });
                  }}
                  className="shrink-0 rounded-lg p-1.5 text-brand-700 hover:bg-brand-50"
                  aria-label="Hear story sentence"
                >
                  <Volume2 size={16} />
                </button>
              </div>
            )}

            {card.pdf_note && (
              <p className="rounded-xl border border-line bg-paper px-3 py-2 text-[11px] font-semibold text-ink-soft">
                {card.pdf_note}
              </p>
            )}
          </div>
        )}
      </Card>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold text-ink-muted">
          After all {setWords.length} cards, you’ll get a quick quiz on this set.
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

function AntonymMatchGame({ setNumber, setWords, totalWordsCount, speed, onGoTest }) {
  const invalidateStats = useInvalidateAntonymStats();
  const [round, setRound] = useState(() => buildAntonymMatchRound(setWords));
  const [activeWordId, setActiveWordId] = useState(null);
  const [showHints, setShowHints] = useState(false);
  const [matchedIds, setMatchedIds] = useState(() => new Set());
  const [matchedOpps, setMatchedOpps] = useState(() => new Set());
  const [matchedResults, setMatchedResults] = useState([]);
  const [feedback, setFeedback] = useState(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [wrongCount, setWrongCount] = useState(0);

  if (!round) {
    return <Alert tone="error">Need at least 2 words in this set to play Match.</Alert>;
  }

  const handleSelectOpp = (oppText) => {
    if (!activeWordId || matchedOpps.has(oppText)) return;
    speakText(oppText, { speed });
    const item = round.words.find((w) => w.id === activeWordId);
    if (!item) return;
    const ok = isCorrectOpposite(item.word_obj, oppText);
    enqueueAntonymAttempt({
      antonym_id: item.id,
      activity_type: 'antonym_match',
      submitted_answer: oppText,
    });
    if (ok) {
      const nextSize = matchedIds.size + 1;
      setCorrectCount((c) => c + 1);
      setMatchedIds((prev) => new Set([...prev, item.id]));
      setMatchedOpps((prev) => new Set([...prev, oppText]));
      setMatchedResults((prev) => [...prev, item.word_obj]);
      setFeedback({ tone: 'success', text: `Matched! ${item.word} ↔ ${oppText}`, wordObj: item.word_obj });
      if (nextSize === round.words.length) {
        markAntonymSetActivityDone(setNumber, 'match');
        flushAntonymAttempts().then(invalidateStats);
      }
    } else {
      setWrongCount((w) => w + 1);
      setFeedback({ tone: 'error', text: 'Nahhh! Try again' });
    }
    setActiveWordId(null);
  };

  const resetRound = () => {
    setRound(buildAntonymMatchRound(setWords));
    setActiveWordId(null);
    setShowHints(false);
    setMatchedIds(new Set());
    setMatchedOpps(new Set());
    setMatchedResults([]);
    setFeedback(null);
  };

  const totalPairs = round.words.length;
  const allMatched = matchedIds.size === totalPairs;
  const activeWord = activeWordId ? round.words.find((w) => w.id === activeWordId) : null;

  return (
    <Card className="mx-auto max-w-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-extrabold text-ink">
          1. Tap a word → 2. Tap its OPPOSITE
          <span className="font-tamil ml-2 text-xs font-medium text-ink-soft">· இடது சொல்லின் எதிர்ச்சொல்லைத் தட்டுங்கள்</span>
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <ScorePill correct={correctCount} wrong={wrongCount} showLabels />
          <Badge tone={allMatched ? 'mint' : 'brand'}>
            {matchedIds.size} / {totalPairs} matched
          </Badge>
          <Badge tone="neutral">
            Set {setNumber} · {totalWordsCount} total
          </Badge>
        </div>
      </div>

      {!allMatched && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setShowHints((h) => !h)}>
            <Lightbulb size={15} aria-hidden="true" /> Hint (தமிழ்)
          </Button>
          {showHints && activeWord?.hint_meaning_ta && (
            <span className="font-tamil rounded-xl border border-sun-200 bg-sun-50 px-3 py-1.5 text-xs font-semibold text-sun-800">
              {activeWord.word}: {activeWord.hint_meaning_ta}
            </span>
          )}
          {showHints && !activeWord?.hint_meaning_ta && (
            <span className="text-xs font-semibold text-sun-800">Tamil hints shown below each word</span>
          )}
        </div>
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
            <span>
              ✓ {feedback.text}
              {feedback.wordObj?.antonym_meaning_ta && (
                <span className="font-tamil ml-2 text-xs font-semibold text-mint-900">
                  ({feedback.wordObj.meaning_ta} ↔ {feedback.wordObj.antonym_meaning_ta})
                </span>
              )}
            </span>
          ) : (
            <span>{feedback.text}</span>
          )}
        </div>
      )}

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="space-y-2.5">
          {round.words.map((item) => {
            const selected = activeWordId === item.id;
            const isMatched = matchedIds.has(item.id);
            return (
              <button
                key={item.id}
                type="button"
                disabled={isMatched}
                onClick={() => {
                  speakText(item.word, { speed });
                  setActiveWordId(item.id);
                  setFeedback(null);
                }}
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
                  </span>
                  {showHints && !isMatched && item.hint_meaning_ta && (
                    <span className="font-tamil pl-6 text-[11px] font-semibold text-sun-800">
                      {item.hint_meaning_ta}
                    </span>
                  )}
                </span>
                {isMatched && <CheckCircle2 size={17} className="shrink-0 text-mint-600" aria-hidden="true" />}
              </button>
            );
          })}
        </div>

        <div className="space-y-2.5">
          {round.opposites.map((item) => {
            const isMatched = matchedOpps.has(item.opposite);
            return (
              <div
                key={item.opposite}
                className={cn(
                  'flex min-h-[54px] items-center gap-2 rounded-xl border-2 px-3 py-2.5 transition',
                  isMatched
                    ? 'border-mint-200 bg-mint-50/60 text-mint-800/70'
                    : activeWordId
                      ? 'border-line bg-white hover:border-rose-300 hover:bg-rose-50/40'
                      : 'border-line bg-paper',
                )}
              >
                <button
                  type="button"
                  disabled={!activeWordId || isMatched}
                  onClick={() => handleSelectOpp(item.opposite)}
                  className={cn(
                    'flex-1 text-left text-base font-semibold disabled:cursor-not-allowed',
                    isMatched ? 'text-mint-800/70 line-through' : 'text-ink disabled:text-ink-soft',
                  )}
                >
                  {item.opposite}
                </button>
                <button
                  type="button"
                  onClick={() => speakText(item.opposite, { speed })}
                  className="shrink-0 rounded-lg p-1.5 text-ink-muted hover:bg-paper-deep hover:text-brand-700"
                  aria-label={`Hear opposite ${item.opposite}`}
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
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="secondary" onClick={resetRound}>
                <RotateCcw size={14} aria-hidden="true" /> Play again
              </Button>
              <Button size="sm" onClick={onGoTest} className="bg-mint-600 hover:bg-mint-700">
                Next: 3. Test <ChevronRight size={15} aria-hidden="true" />
              </Button>
            </div>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {matchedResults.map((w) => (
              <div key={w.antonym_id} className="rounded-xl border border-mint-200 bg-mint-50/50 p-3">
                <p className="text-sm font-extrabold text-ink">
                  {w.word} <span className="text-rose-600">↔ {w.antonym_display}</span>
                </p>
                <p className="font-tamil mt-0.5 text-xs text-brand-800">
                  {w.meaning_ta} ↔ {w.antonym_meaning_ta}
                </p>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className="mt-4">
          <Button size="sm" variant="secondary" onClick={resetRound}>
            <RotateCcw size={15} aria-hidden="true" /> Shuffle
          </Button>
        </div>
      )}
    </Card>
  );
}

function AntonymTestMode({ setNumber, setWords, allWords, totalWordsCount, speed, onBack }) {
  const invalidateStats = useInvalidateAntonymStats();
  const [questions, setQuestions] = useState(() => buildAntonymMcqQuestions({ allWords, setWords }));
  const [idx, setIdx] = useState(0);
  const [answers, setAnswers] = useState({});
  const [showHint, setShowHint] = useState(false);

  // Preload all Test Mode words + ALL 4 options for every question in this set for 0ms instant playback!
  useEffect(() => {
    if (!Array.isArray(questions) || questions.length === 0) return;
    const priority = [];
    for (const qItem of questions.slice(idx, idx + 2)) {
      if (qItem.word) priority.push({ text: qItem.word, lang: 'en' });
      for (const opt of qItem.options || []) priority.push({ text: opt, lang: 'en' });
      if (qItem.hint_meaning_ta) priority.push({ text: qItem.hint_meaning_ta, lang: 'ta' });
    }
    preloadAudioPriority(priority);
    const bg = [];
    for (const qItem of questions.slice(idx + 2)) {
      if (qItem.word) bg.push({ text: qItem.word, lang: 'en' });
      for (const opt of qItem.options || []) bg.push({ text: opt, lang: 'en' });
    }
    if (bg.length) preloadAudioBatch(bg);
  }, [questions, idx]);
  const [result, setResult] = useState(null);
  const [isRepeat, setIsRepeat] = useState(false);
  const [sessionCorrect, setSessionCorrect] = useState(0);
  const [sessionWrong, setSessionWrong] = useState(0);

  const handleSubmit = () => {
    const results = questions.map((q) =>
      gradeAntonymQuestion({ question: q, selectedAnswer: answers[q.antonym_id] || '', allWords }),
    );
    const score = results.filter((r) => r.is_correct).length;
    const wrongIds = [...new Set(results.filter((r) => !r.is_correct).map((r) => r.antonym_id))];
    setSessionCorrect((c) => c + score);
    setSessionWrong((w) => w + (results.length - score));
    setResult({
      score,
      total: results.length,
      percentage: results.length ? Math.round((score / results.length) * 100) : 0,
      results,
      wrongIds,
    });
    results.forEach((r) =>
      enqueueAntonymAttempt({
        antonym_id: r.antonym_id,
        activity_type: 'antonym_mcq',
        submitted_answer: r.selected_answer || '',
      }),
    );
    if (wrongIds.length === 0) markAntonymSetActivityDone(setNumber, 'test');
    flushAntonymAttempts().then(invalidateStats);
  };

  if (result) {
    const allRight = result.wrongIds.length === 0;
    return (
      <div className="mx-auto max-w-3xl space-y-4">
        <Card className="p-6 text-center">
          <div className="flex flex-wrap items-center justify-center gap-2">
            <Badge tone={allRight ? 'mint' : 'sun'}>Set {setNumber} Test Result</Badge>
            <ScorePill correct={sessionCorrect} wrong={sessionWrong} showLabels />
          </div>
          <h2 className="mt-3 text-3xl font-extrabold text-ink">
            {result.score} / {result.total} ({result.percentage}%)
          </h2>
          <p className="font-tamil mt-1 text-sm text-ink-soft">
            {allRight
              ? 'மிகச் சிறப்பு! இந்த செட்டில் உள்ள எல்லா எதிர்ச்சொற்களும் சரி.'
              : 'தவறான சொற்களை சரியாக எழுதும் வரை மீண்டும் முயற்சி செய்யுங்கள்.'}
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            {!allRight ? (
              <Button
                onClick={() => {
                  const wrongSet = new Set(result.wrongIds);
                  const nextQs = questions.filter((q) => wrongSet.has(q.antonym_id));
                  setQuestions(nextQs);
                  setAnswers({});
                  setIdx(0);
                  setShowHint(false);
                  setIsRepeat(true);
                  setResult(null);
                  if (nextQs[0]) speakText(nextQs[0].word, { speed });
                }}
              >
                <RotateCcw size={16} aria-hidden="true" /> Repeat wrong ({result.wrongIds.length})
              </Button>
            ) : (
              <Button onClick={onBack} className="bg-mint-600 hover:bg-mint-700">
                Done — Back to Sets
              </Button>
            )}
          </div>
        </Card>

        <div className="space-y-3">
          {result.results.map((r) => (
            <Card
              key={r.antonym_id}
              className={cn('p-4', r.is_correct ? 'border-mint-200 bg-mint-50/60' : 'border-rose-200 bg-rose-50/60')}
            >
              <div className="flex flex-wrap items-center gap-2">
                {r.is_correct ? (
                  <CheckCircle2 size={18} className="text-mint-700" aria-hidden="true" />
                ) : (
                  <XCircle size={18} className="text-rose-700" aria-hidden="true" />
                )}
                <span className="text-base font-extrabold text-ink">
                  {r.word} <span className="text-rose-600">↔ {r.correct_answer}</span>
                </span>
                {!r.is_correct && (
                  <span className="text-xs font-semibold text-rose-700">
                    (Picked: {r.selected_answer || 'Skipped'})
                  </span>
                )}
              </div>
              {!r.is_correct && r.selected_option_note && (
                <p className="mt-1 text-xs font-semibold text-rose-800">{r.selected_option_note}</p>
              )}
              <p className="font-tamil mt-1 text-xs text-brand-800">
                {r.word_obj.meaning_ta} ↔ {r.word_obj.antonym_meaning_ta}
              </p>
              {r.word_obj.prefix_tip && (
                <p className="mt-1 text-xs font-bold text-sun-900">Prefix Trick: {r.word_obj.prefix_tip}</p>
              )}
            </Card>
          ))}
        </div>
      </div>
    );
  }

  const q = questions[idx];
  if (!q) return null;
  const total = questions.length;

  return (
    <Card className="mx-auto max-w-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          {isRepeat && <Badge tone="sun">Repeat wrong</Badge>}
          <Badge tone="neutral">
            Question {idx + 1} / {total}
          </Badge>
          <Badge tone="brand">
            Set {setNumber} · {totalWordsCount} total
          </Badge>
        </div>
        <ScorePill correct={sessionCorrect} wrong={sessionWrong} showLabels />
      </div>

      <ProgressBar value={Math.round(((idx + 1) / total) * 100)} tone="brand" className="mt-3" label="Test progress" />

      <p className="mt-4 text-xs font-bold text-ink-muted">Choose the correct OPPOSITE (எதிர்ச்சொல்):</p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <h2 className="text-3xl font-extrabold tracking-tight text-brand-700 sm:text-4xl">{q.word}</h2>
        <TamilReadHint word={q.word} className="text-lg sm:text-xl" />
        <Button size="sm" onClick={() => speakText(q.word, { speed })}>
          <Volume2 size={16} aria-hidden="true" /> Listen
        </Button>
        <Button size="sm" variant="secondary" onClick={() => speakText(q.word, { slow: true })}>
          Very Slow
        </Button>
        {q.hint_meaning_ta && (
          <Button size="sm" variant="secondary" onClick={() => setShowHint((h) => !h)}>
            <Lightbulb size={15} aria-hidden="true" /> Hint (தமிழ்)
          </Button>
        )}
      </div>

      {showHint && (
        <div className="mt-3">
          <VocabImageCard word={q.word} size="sm" />
        </div>
      )}

      {showHint && q.hint_meaning_ta && (
        <p className="font-tamil mt-3 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-sm font-semibold text-sun-800">
          தமிழ் குறிப்பு: {q.hint_meaning_ta} (இதன் எதிர்ச்சொல்லைத் தேர்ந்தெடுங்கள்!)
        </p>
      )}

      <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
        {q.options.map((opt, i) => {
          const letter = ['A', 'B', 'C', 'D'][i];
          const picked = answers[q.antonym_id] === opt;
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
                onClick={() => setAnswers((prev) => ({ ...prev, [q.antonym_id]: opt }))}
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
            speakText(questions[nextIdx].word, { speed });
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
              speakText(questions[nextIdx].word, { speed });
            }}
          >
            Next <ChevronRight size={16} aria-hidden="true" />
          </Button>
        ) : (
          <Button onClick={handleSubmit} className="bg-mint-600 hover:bg-mint-700">
            Submit Test
          </Button>
        )}
      </div>
    </Card>
  );
}
