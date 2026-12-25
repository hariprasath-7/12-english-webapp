import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Eye,
  Lightbulb,
  ListChecks,
  KeyRound,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';

import { useLesson, useStudyQuestions } from '../../features/lessons/hooks';
import { useFillBlankResponse, useMcqResponse, useWrittenResponse } from '../../features/study/hooks';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  PageLoader,
  ProgressBar,
} from '../../components/ui';
import { BilingualBlock, DifficultyBadge, FeedbackBanner, QuestionTypeBadge } from '../../components/learning';
import ScorePill from '../../components/ScorePill';
import { cn } from '../../utils/cn';
import { QUESTION_TYPE_LABELS } from '../../utils/format';
import { getErrorMessage } from '../../services/apiClient';

function optionStateClasses({ result, option, selectedOptionId }) {
  if (!result) return 'border-line bg-white hover:border-brand-300 hover:bg-brand-50/40';
  if (option.is_correct) return 'border-mint-500 bg-mint-50/80';
  if (option.id === selectedOptionId) return 'border-rose-400 bg-rose-50/70';
  return 'border-line bg-white opacity-75';
}

function McqStudy({ question, state, setState, error }) {
  const mutation = useMcqResponse();
  const [pendingOption, setPendingOption] = useState(null);
  const result = state.mcqResult;
  const selectedOptionId = state.selectedOptionId;

  const choose = (optionId) => {
    if (result || mutation.isPending) return;
    setPendingOption(optionId);
    mutation.mutate(
      { questionId: question.id, optionId },
      {
        onSuccess: (data) => setState({ selectedOptionId: optionId, mcqResult: data, error: '' }),
        onError: (err) => setState({ error: getErrorMessage(err) }),
        onSettled: () => setPendingOption(null),
      },
    );
  };

  const retry = () => setState({ selectedOptionId: null, mcqResult: null, error: '' });

  return (
    <div className="space-y-4">
      <div className="space-y-2.5" role="radiogroup" aria-label="Answer options">
        {question.options.map((option) => {
          const isSelected = selectedOptionId === option.id;
          const showResult = Boolean(result);
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={isSelected}
              disabled={showResult || mutation.isPending}
              onClick={() => choose(option.id)}
              className={cn(
                'flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-150',
                optionStateClasses({ result, option, selectedOptionId }),
                !showResult && 'cursor-pointer active:scale-[0.995]',
                showResult && 'cursor-default',
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-extrabold',
                  showResult && option.is_correct
                    ? 'border-mint-600 bg-mint-600 text-white'
                    : showResult && isSelected
                      ? 'border-rose-600 bg-rose-600 text-white'
                      : isSelected
                        ? 'border-brand-600 bg-brand-600 text-white'
                        : 'border-line bg-paper text-ink-soft',
                )}
              >
                {pendingOption === option.id ? '…' : option.option_label}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] leading-snug font-semibold text-ink">{option.text_en}</span>
                {option.text_ta && (
                  <span className="font-tamil mt-0.5 block text-sm text-ink-soft">{option.text_ta}</span>
                )}
              </span>
              {showResult && option.is_correct && (
                <CheckCircle2 size={20} className="mt-0.5 shrink-0 text-mint-600" aria-label="Correct answer" />
              )}
              {showResult && isSelected && !option.is_correct && (
                <XCircle size={20} className="mt-0.5 shrink-0 text-rose-500" aria-label="Your answer, incorrect" />
              )}
            </button>
          );
        })}
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {!result && (
        <p className="text-xs text-ink-muted">Choose an option to see the correct answer and explanations.</p>
      )}

      {result && (
        <div className="space-y-5 animate-fade-up">
          <FeedbackBanner
            correct={result.is_correct}
            correctText="Correct! You picked the right answer."
            wrongText={`Not quite. The correct answer is option ${result.correct_option_label}. It’s okay — read why below.`}
          />

          {(result.explanation_en || result.explanation_ta) && (
            <div>
              <h4 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-ink">
                <Lightbulb size={16} className="text-sun-500" aria-hidden="true" /> Why this is the answer
              </h4>
              <BilingualBlock english={result.explanation_en} tamil={result.explanation_ta} />
            </div>
          )}

          <div>
            <h4 className="mb-2 flex items-center gap-1.5 text-sm font-extrabold text-ink">
              <ListChecks size={16} className="text-brand-600" aria-hidden="true" /> Why each option is right or wrong
            </h4>
            <ul className="space-y-3">
              {result.options.map((option) => {
                const isCorrect = option.is_correct;
                const isYours = option.id === selectedOptionId;
                return (
                  <li
                    key={option.id}
                    className={cn(
                      'rounded-2xl border p-4',
                      isCorrect
                        ? 'border-mint-200 bg-mint-50/50'
                        : isYours
                          ? 'border-rose-200 bg-rose-50/40'
                          : 'border-line bg-paper/60',
                    )}
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={cn(
                          'flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-extrabold',
                          isCorrect
                            ? 'bg-mint-600 text-white'
                            : isYours
                              ? 'bg-rose-600 text-white'
                              : 'bg-paper-deep text-ink-soft',
                        )}
                      >
                        {option.option_label}
                      </span>
                      <span className="text-sm font-semibold text-ink">{option.text_en}</span>
                      {isCorrect && <Badge tone="mint">Correct answer</Badge>}
                      {isYours && !isCorrect && <Badge tone="rose">Your answer</Badge>}
                    </div>
                    <div className="mt-2.5 space-y-2">
                      {option.explanation_en && (
                        <p className="text-sm leading-relaxed text-ink-soft">
                          <span className="font-bold text-brand-700">English: </span>
                          {option.explanation_en}
                        </p>
                      )}
                      {option.explanation_ta && (
                        <p className="font-tamil text-sm leading-relaxed text-ink-soft">
                          <span className="font-bold text-sun-700">தமிழ்: </span>
                          {option.explanation_ta}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="sm" onClick={retry}>
              <RotateCcw size={14} aria-hidden="true" /> Try this question again
            </Button>
            <span className="text-xs font-semibold text-ink-muted">
              {result.progress_status === 'learned' ? 'Marked as learned ✓' : 'Added to “Need more practice”'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function FillBlankStudy({ question, state, setState, error }) {
  const mutation = useFillBlankResponse();
  const result = state.fillResult;
  const value = state.fillAnswer ?? '';

  const check = (event) => {
    event.preventDefault();
    const answer = value.trim();
    if (!answer || mutation.isPending) return;
    mutation.mutate(
      { questionId: question.id, answer },
      {
        onSuccess: (data) => setState({ fillResult: data, error: '' }),
        onError: (err) => setState({ error: getErrorMessage(err) }),
      },
    );
  };

  const retry = () => setState({ fillResult: null, fillAnswer: '', error: '' });

  return (
    <div className="space-y-4">
      <form onSubmit={check} className="space-y-3">
        <label htmlFor={`fill-${question.id}`} className="block text-sm font-bold text-ink">
          Type the missing word or phrase
        </label>
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <Input
            id={`fill-${question.id}`}
            value={value}
            onChange={(event) => setState({ fillAnswer: event.target.value })}
            placeholder="Your answer…"
            disabled={Boolean(result) || mutation.isPending}
            autoComplete="off"
            className="text-base"
          />
          {!result && (
            <Button type="submit" loading={mutation.isPending} disabled={!value.trim()} className="shrink-0">
              Check answer
            </Button>
          )}
        </div>
      </form>

      {error && <Alert tone="error">{error}</Alert>}

      {result && (
        <div className="space-y-4 animate-fade-up">
          <FeedbackBanner
            correct={result.is_correct}
            correctText="Correct! You got it."
            wrongText="Not quite. Look at the expected answer below — you’ll get it next time."
          />

          <div className="rounded-2xl border border-line bg-paper/70 p-4">
            <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">Your answer</p>
            <p className="mt-1 text-sm font-semibold text-ink">{result.submitted_answer}</p>
            <p className="mt-3 text-xs font-bold tracking-wide text-ink-muted uppercase">
              Expected answer{result.expected_answers.length > 1 ? 's' : ''}
            </p>
            <div className="mt-1.5 flex flex-wrap gap-2">
              {result.expected_answers.map((answer) => (
                <span
                  key={answer}
                  className="rounded-lg border border-mint-200 bg-mint-50 px-2.5 py-1 text-sm font-semibold text-mint-800"
                >
                  {answer}
                </span>
              ))}
            </div>
          </div>

          <BilingualBlock english={result.explanation_en} tamil={result.explanation_ta} />

          <div className="flex flex-wrap items-center gap-3">
            <Button variant="secondary" size="sm" onClick={retry}>
              <RotateCcw size={14} aria-hidden="true" /> Try again
            </Button>
            <span className="text-xs font-semibold text-ink-muted">
              {result.progress_status === 'learned' ? 'Marked as learned ✓' : 'Added to “Need more practice”'}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

function WrittenStudy({ question, state, setState, error }) {
  const mutation = useWrittenResponse();
  const [pendingAction, setPendingAction] = useState('');
  const result = state.writtenResult;
  const revealed = Boolean(result);
  const activeAssessment =
    state.selfAssessment ||
    (['got_it', 'need_practice'].includes(result?.recorded_result) ? result.recorded_result : null);
  const text = state.writtenText ?? '';

  const reveal = () => {
    if (mutation.isPending) return;
    setPendingAction('reveal');
    mutation.mutate(
      { questionId: question.id, selfAssessment: null },
      {
        onSuccess: (data) => setState({ writtenResult: data, error: '' }),
        onError: (err) => setState({ error: getErrorMessage(err) }),
        onSettled: () => setPendingAction(''),
      },
    );
  };

  const assess = (value) => {
    if (mutation.isPending) return;
    setPendingAction(value);
    mutation.mutate(
      { questionId: question.id, selfAssessment: value },
      {
        onSuccess: (data) => setState({ writtenResult: data, selfAssessment: value, error: '' }),
        onError: (err) => setState({ error: getErrorMessage(err) }),
        onSettled: () => setPendingAction(''),
      },
    );
  };

  return (
    <div className="space-y-4">
      <div>
        <label htmlFor={`written-${question.id}`} className="mb-1.5 block text-sm font-bold text-ink">
          Write your answer {question.marks === 2 ? '(2 marks — 2 or 3 sentences)' : '(4 marks — a short paragraph)'}
        </label>
        <textarea
          id={`written-${question.id}`}
          rows={5}
          value={text}
          onChange={(event) => setState({ writtenText: event.target.value })}
          placeholder="Try writing your answer in your own words first. Then reveal the model answer to compare."
          disabled={mutation.isPending}
          className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted/70 shadow-sm transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none disabled:opacity-70"
        />
        <p className="mt-1.5 text-xs text-ink-muted">
          Writing your own answer first helps it stick. Your answer is not sent for marking — you will compare it with
          the model answer.
        </p>
      </div>

      {error && <Alert tone="error">{error}</Alert>}

      {!revealed && (
        <Button onClick={reveal} loading={pendingAction === 'reveal'} variant="primary">
          <Eye size={16} aria-hidden="true" /> Show model answer
        </Button>
      )}

      {revealed && result && (
        <div className="space-y-5 animate-fade-up">
          <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-4 sm:p-5">
            <h4 className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-ink">
              <BookOpen size={16} className="text-brand-600" aria-hidden="true" /> Model answer
            </h4>
            <BilingualBlock
              english={result.model_answer_en}
              tamil={result.model_answer_ta || question.model_answer_ta}
              englishLabel="Model answer — simple English"
              tamilLabel="மாதிரி விடை — தமிழில்"
            />
          </div>

          {((result.keywords && result.keywords.length > 0) ||
            (result.expected_points && result.expected_points.length > 0)) && (
            <div className="grid gap-4 md:grid-cols-2">
              {result.keywords?.length > 0 && (
                <div className="rounded-2xl border border-sun-200 bg-sun-50/60 p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-sun-700 uppercase">
                    <KeyRound size={13} aria-hidden="true" /> Important keywords
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {result.keywords.map((keyword) => (
                      <span
                        key={keyword}
                        className="rounded-lg border border-sun-200 bg-white px-2.5 py-1 text-sm font-semibold text-ink"
                      >
                        {keyword}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {result.expected_points?.length > 0 && (
                <div className="rounded-2xl border border-mint-200 bg-mint-50/60 p-4">
                  <p className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-mint-800 uppercase">
                    <ListChecks size={13} aria-hidden="true" /> Expected answer points
                  </p>
                  <ul className="space-y-1.5">
                    {result.expected_points.map((point) => (
                      <li key={point} className="flex items-start gap-2 text-sm leading-snug text-ink">
                        <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-mint-600" aria-hidden="true" />
                        {point}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          <BilingualBlock english={result.explanation_en} tamil={result.explanation_ta} />

          <div className="rounded-2xl border border-line bg-paper/70 p-4 sm:p-5">
            <h4 className="text-sm font-extrabold text-ink">Compare your answer with the model answer</h4>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Tick the keywords and points your answer covered. Then be honest — how did you do?
            </p>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => assess('got_it')}
                disabled={mutation.isPending}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition disabled:opacity-60',
                  activeAssessment === 'got_it'
                    ? 'border-mint-600 bg-mint-600 text-white shadow-sm'
                    : 'border-mint-200 bg-white text-mint-800 hover:bg-mint-50',
                )}
              >
                {pendingAction === 'got_it' ? 'Saving…' : <CheckCircle2 size={17} aria-hidden="true" />} Got it
              </button>
              <button
                type="button"
                onClick={() => assess('need_practice')}
                disabled={mutation.isPending}
                className={cn(
                  'flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition disabled:opacity-60',
                  activeAssessment === 'need_practice'
                    ? 'border-sun-500 bg-sun-400 text-ink shadow-sm'
                    : 'border-sun-200 bg-white text-sun-700 hover:bg-sun-50',
                )}
              >
                {pendingAction === 'need_practice' ? 'Saving…' : <Sparkles size={17} aria-hidden="true" />} Need more
                practice
              </button>
            </div>
            {activeAssessment && (
              <p className="mt-3 text-xs font-semibold text-ink-soft">
                {activeAssessment === 'got_it'
                  ? 'Great! This question is now marked as learned.'
                  : 'No problem — this question is added to “Need more practice” so you can try it again.'}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const STUDY_SET_SIZE = 5;

function chunkQuestions(items, size) {
  const out = [];
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size));
  return out;
}

export default function StudyPage() {
  const { chapterId } = useParams();
  const questionsQuery = useStudyQuestions(chapterId);
  const lessonQuery = useLesson(chapterId);
  const [setIdx, setSetIdx] = useState(0);
  const [responses, setResponses] = useState({});
  const [customQueueIds, setCustomQueueIds] = useState(null);
  const [masteredIds, setMasteredIds] = useState(() => new Set());
  const [setDone, setSetDone] = useState(false);
  const [requeueNotice, setRequeueNotice] = useState('');

  const allQuestions = questionsQuery.data || [];
  const sets = chunkQuestions(allQuestions, STUDY_SET_SIZE);
  const currentSet = sets[setIdx] || [];
  const questionById = new Map(allQuestions.map((q) => [q.id, q]));
  const queueIds = customQueueIds ?? currentSet.map((q) => q.id);
  const current = queueIds.length > 0 ? questionById.get(queueIds[0]) : undefined;
  const lesson = lessonQuery.data;

  const updateQuestionState = (questionId, patch) => {
    setResponses((prev) => ({
      ...prev,
      [questionId]: { ...(prev[questionId] || {}), ...patch },
    }));
  };

  const questionStatus = (question) => {
    if (masteredIds.has(question.id)) return 'correct';
    const state = responses[question.id];
    if (!state) return 'unseen';
    if (state.mcqResult) return state.mcqResult.is_correct ? 'correct' : 'wrong';
    if (state.fillResult) return state.fillResult.is_correct ? 'correct' : 'wrong';
    if (state.selfAssessment === 'got_it') return 'correct';
    if (state.selfAssessment === 'need_practice') return 'wrong';
    if (state.writtenResult?.recorded_result === 'revealed') return 'seen';
    return 'unseen';
  };

  const setMasteredCount = currentSet.filter((q) => questionStatus(q) === 'correct').length;
  const correctCount = allQuestions.filter((q) => questionStatus(q) === 'correct').length;
  const wrongCount = allQuestions.filter((q) => questionStatus(q) === 'wrong').length;

  const handleAdvance = () => {
    if (!current) return;
    const status = questionStatus(current);
    const rest = queueIds.slice(1);

    if (status === 'correct') {
      const nextMastered = new Set([...masteredIds, current.id]);
      setMasteredIds(nextMastered);
      setRequeueNotice('');
      if (rest.length === 0) {
        setCustomQueueIds([]);
        setSetDone(true);
      } else {
        setCustomQueueIds(rest);
      }
    } else if (status === 'wrong') {
      // Clear previous wrong response and push back to the end of THIS Set of 5!
      setResponses((prev) => {
        const updated = { ...prev };
        delete updated[current.id];
        return updated;
      });
      setCustomQueueIds([...rest, current.id]);
      setRequeueNotice('That missed question will come back in this set until you answer it right!');
    } else {
      // Unanswered item stays in the set queue
      setCustomQueueIds([...rest, current.id]);
      setRequeueNotice('');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openNextSet = () => {
    const nextIdx = setIdx + 1;
    setSetIdx(nextIdx);
    setCustomQueueIds(null);
    setSetDone(false);
    setRequeueNotice('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const jumpToQuestion = (targetId) => {
    if (setDone) setSetDone(false);
    const without = queueIds.filter((id) => id !== targetId);
    setCustomQueueIds([targetId, ...without]);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const setPct = currentSet.length ? Math.round((setMasteredCount / currentSet.length) * 100) : 0;
  const statusStyles = {
    correct: 'border-mint-500 bg-mint-50 text-mint-800',
    wrong: 'border-rose-400 bg-rose-50 text-rose-700',
    seen: 'border-brand-400 bg-brand-50 text-brand-700',
    unseen: 'border-line bg-white text-ink-muted',
  };

  const title = lesson ? `Unit ${lesson.chapter_number}: ${lesson.title}` : 'Study Mode';
  const hasMoreSets = setIdx < sets.length - 1;
  const currentStatus = current ? questionStatus(current) : 'unseen';

  return (
    <div className="mx-auto max-w-3xl animate-fade-up">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          to={`/lessons/${chapterId}`}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back to lesson
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <ScorePill correct={correctCount} wrong={wrongCount} showLabels />
          {sets.length > 1 && (
            <Badge tone="brand">
              Set {setIdx + 1} / {sets.length}
            </Badge>
          )}
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-xs font-bold text-brand-700">
            <Sparkles size={13} aria-hidden="true" /> Study Mode
          </span>
        </div>
      </div>

      <h1 className="text-xl leading-tight font-extrabold tracking-tight text-ink text-balance sm:text-2xl">{title}</h1>

      {questionsQuery.isLoading && <PageLoader label="Loading study questions…" />}
      {questionsQuery.isError && (
        <ErrorState error={questionsQuery.error} onRetry={questionsQuery.refetch} className="mt-6" />
      )}

      {!questionsQuery.isLoading && !questionsQuery.isError && allQuestions.length === 0 && (
        <EmptyState
          className="mt-6"
          icon={BookOpen}
          title="No practice questions yet"
          description="This lesson has reading material, but no published questions yet. Read the lesson and check back soon."
          action={
            <Link to={`/lessons/${chapterId}`}>
              <Button variant="secondary">Read the lesson</Button>
            </Link>
          }
        />
      )}

      {setDone && (
        <Card className="mt-6 p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-mint-50 text-mint-700">
            <CheckCircle2 size={30} aria-hidden="true" />
          </div>
          <Badge tone="mint" className="mt-3">
            {sets.length > 1 ? `Set ${setIdx + 1} of ${sets.length} Complete` : 'All Questions Mastered'}
          </Badge>
          <h2 className="mt-3 text-2xl font-extrabold text-ink">
            All {currentSet.length} questions in this set mastered!
          </h2>
          <p className="mt-1 text-sm text-ink-soft">Every question was answered right before finishing this set.</p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            {hasMoreSets ? (
              <Button size="lg" onClick={openNextSet} className="bg-mint-600 hover:bg-mint-700">
                Next {(sets[setIdx + 1] || []).length} questions <ArrowRight size={16} aria-hidden="true" />
              </Button>
            ) : (
              <Link to={`/lessons/${chapterId}`}>
                <Button size="lg" variant="success">
                  Finish lesson <CheckCircle2 size={16} aria-hidden="true" />
                </Button>
              </Link>
            )}
          </div>
        </Card>
      )}

      {!setDone && current && (
        <>
          {/* Progress & Set-of-5 navigator */}
          <div className="mt-5 space-y-3">
            <div className="flex items-center justify-between text-xs font-semibold text-ink-muted">
              <span>
                {sets.length > 1 ? `Set ${setIdx + 1} · ` : ''}
                {setMasteredCount}/{currentSet.length} mastered
              </span>
              <span>{queueIds.length} left in this set</span>
            </div>
            <ProgressBar value={setPct} label="Set mastery progress" />
            <div className="flex flex-wrap gap-1.5" aria-label="Question navigator">
              {currentSet.map((question, i) => {
                const status = questionStatus(question);
                const isCurrent = question.id === current.id;
                return (
                  <button
                    key={question.id}
                    type="button"
                    onClick={() => jumpToQuestion(question.id)}
                    aria-label={`Question ${i + 1} (${status})`}
                    aria-current={isCurrent ? 'step' : undefined}
                    className={cn(
                      'flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-extrabold transition hover:scale-105',
                      statusStyles[status],
                      isCurrent && 'ring-2 ring-brand-500 ring-offset-2 ring-offset-paper',
                    )}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>
          </div>

          {requeueNotice && (
            <p className="mt-4 rounded-xl border border-sun-200 bg-sun-50 px-3.5 py-2 text-xs font-bold text-sun-800">
              {requeueNotice}
            </p>
          )}

          {/* Question card */}
          <Card key={current.id} className="mt-5 overflow-hidden animate-fade-up">
            <div className="border-b border-line bg-paper/60 px-5 py-4 sm:px-6">
              <div className="flex flex-wrap items-center gap-2">
                <QuestionTypeBadge type={current.question_type} />
                <span className="rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-semibold text-ink-soft">
                  {current.marks} {current.marks === 1 ? 'mark' : 'marks'}
                </span>
                <DifficultyBadge difficulty={current.difficulty} />
                {current.is_important && <Badge tone="sun">Important question</Badge>}
              </div>
              <h2 className="mt-3 text-lg leading-snug font-bold text-ink sm:text-xl">{current.prompt}</h2>
              {current.prompt_ta && (
                <p className="font-tamil mt-1.5 text-sm leading-relaxed text-ink-soft">{current.prompt_ta}</p>
              )}
            </div>

            <div className="px-5 py-5 sm:px-6 sm:py-6">
              {current.question_type === 'mcq' && (
                <McqStudy
                  question={current}
                  state={responses[current.id] || {}}
                  setState={(patch) => updateQuestionState(current.id, patch)}
                  error={responses[current.id]?.error}
                />
              )}
              {current.question_type === 'fill_blank' && (
                <FillBlankStudy
                  question={current}
                  state={responses[current.id] || {}}
                  setState={(patch) => updateQuestionState(current.id, patch)}
                  error={responses[current.id]?.error}
                />
              )}
              {current.question_type === 'written' && (
                <WrittenStudy
                  question={current}
                  state={responses[current.id] || {}}
                  setState={(patch) => updateQuestionState(current.id, patch)}
                  error={responses[current.id]?.error}
                />
              )}

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2 border-t border-dashed border-line pt-4 text-xs text-ink-muted">
                <span>{QUESTION_TYPE_LABELS[current.question_type]}</span>
                {current.source_reference && (
                  <span className="inline-flex items-center gap-1">
                    <BookOpen size={12} aria-hidden="true" /> Source: {current.source_reference}
                  </span>
                )}
              </div>
            </div>
          </Card>

          {/* Footer navigation */}
          <div className="mt-5 flex items-center justify-end gap-3">
            {currentStatus === 'wrong' ? (
              <Button onClick={handleAdvance} variant="sun">
                <RotateCcw size={16} aria-hidden="true" /> Next (will come back in this set)
              </Button>
            ) : currentStatus === 'correct' && queueIds.length === 1 ? (
              <Button onClick={handleAdvance} variant="success">
                {hasMoreSets ? 'Finish set' : 'Finish for now'} <CheckCircle2 size={16} aria-hidden="true" />
              </Button>
            ) : (
              <Button onClick={handleAdvance}>
                Next question <ArrowRight size={16} aria-hidden="true" />
              </Button>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white/70 px-4 py-3 text-sm">
            <p className="text-ink-soft">Feeling ready to test yourself?</p>
            <Link
              to={`/lessons/${chapterId}`}
              className="inline-flex items-center gap-1.5 font-bold text-brand-700 hover:underline"
            >
              <ClipboardList size={15} aria-hidden="true" /> Go to lesson & start a test
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
