import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Clock,
  Send,
  SkipForward,
} from 'lucide-react';

import { useSaveResponse, useSubmitTest, useTest } from '../../features/tests/hooks';
import { Alert, Button, Card, ErrorState, Input, Modal, PageLoader, ProgressBar } from '../../components/ui';
import { DifficultyBadge, QuestionTypeBadge } from '../../components/learning';
import { cn } from '../../utils/cn';
import { getErrorMessage } from '../../services/apiClient';

function answerToPayload(question, answer) {
  if (question.question_type === 'mcq') {
    return { selected_option_id: answer.selected_option_id || null };
  }
  return { answer_text: (answer.answer_text || '').trim() };
}

function isAnswerFilled(question, answer) {
  if (!answer) return false;
  if (question.question_type === 'mcq') return Boolean(answer.selected_option_id);
  return Boolean((answer.answer_text || '').trim());
}

export default function TestPage() {
  const { testId } = useParams();
  const navigate = useNavigate();
  const testQuery = useTest(testId);
  const saveResponse = useSaveResponse(testId);
  const submitTest = useSubmitTest(testId);

  const [index, setIndex] = useState(0);
  const [localAnswers, setLocalAnswers] = useState({});
  const [savedAnswers, setSavedAnswers] = useState({});
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [actionError, setActionError] = useState('');
  const initializedFor = useRef(null);

  const test = testQuery.data;
  const questions = useMemo(() => test?.questions || [], [test]);

  useEffect(() => {
    if (!test || initializedFor.current === test.id) return;
    initializedFor.current = test.id;
    const initial = {};
    test.questions.forEach((q) => {
      initial[q.response_id] = {
        selected_option_id: q.selected_option_id || null,
        selected_option_label: q.selected_option_label || null,
        answer_text: q.answer_text || '',
      };
    });
    setLocalAnswers(initial);
    setSavedAnswers(initial);
    setIndex(0);
  }, [test]);

  if (testQuery.isLoading) return <PageLoader label="Loading your test…" />;
  if (testQuery.isError) {
    return (
      <div className="mx-auto max-w-2xl space-y-4">
        <Link
          to="/lessons"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Lessons
        </Link>
        <ErrorState error={testQuery.error} onRetry={testQuery.refetch} />
      </div>
    );
  }
  if (!test) return null;

  if (test.status === 'submitted') {
    return (
      <div className="mx-auto max-w-xl">
        <Card className="p-8 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-mint-50 text-mint-600">
            <CheckCircle2 size={24} aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-ink">This test is already submitted</h1>
          <p className="mt-2 text-sm text-ink-soft">
            Submitted tests cannot be changed. You can still look at your answers, explanations and written
            self-assessment.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <Button onClick={() => navigate(`/tests/${testId}/result`)}>View results</Button>
            <Link to="/lessons">
              <Button variant="secondary">Back to lessons</Button>
            </Link>
          </div>
        </Card>
      </div>
    );
  }

  if (questions.length === 0) {
    return (
      <div className="mx-auto max-w-xl">
        <Card className="p-8 text-center">
          <h1 className="text-lg font-extrabold text-ink">This test has no questions</h1>
          <Link to="/lessons" className="mt-4 inline-flex">
            <Button variant="secondary">Back to lessons</Button>
          </Link>
        </Card>
      </div>
    );
  }

  const current = questions[Math.min(index, questions.length - 1)];
  const currentAnswer = localAnswers[current.response_id] || {};
  const answeredCount = questions.filter((q) => isAnswerFilled(q, localAnswers[q.response_id])).length;
  const unansweredCount = questions.length - answeredCount;
  const writtenCount = questions.filter((q) => q.question_type === 'written').length;
  const progressPct = (answeredCount / questions.length) * 100;

  const persist = async (question, answer) => {
    const payload = answerToPayload(question, answer);
    const data = await saveResponse.mutateAsync({ responseId: question.response_id, payload });
    setSavedAnswers((prev) => ({
      ...prev,
      [question.response_id]: {
        selected_option_id: data.selected_option_id || null,
        selected_option_label: data.selected_option_label || null,
        answer_text: data.answer_text || '',
      },
    }));
  };

  const setAnswer = (question, patch) => {
    setLocalAnswers((prev) => ({
      ...prev,
      [question.response_id]: { ...(prev[question.response_id] || {}), ...patch },
    }));
  };

  const chooseOption = (question, option) => {
    setActionError('');
    const next = { selected_option_id: option.id, selected_option_label: option.option_label, answer_text: '' };
    setAnswer(question, next);
    saveResponse.mutate(
      { responseId: question.response_id, payload: { selected_option_id: option.id } },
      {
        onSuccess: (data) =>
          setSavedAnswers((prev) => ({
            ...prev,
            [question.response_id]: {
              selected_option_id: data.selected_option_id || null,
              selected_option_label: data.selected_option_label || null,
              answer_text: '',
            },
          })),
        onError: (err) => setActionError(getErrorMessage(err)),
      },
    );
  };

  const persistTextOnBlur = (question) => {
    const local = localAnswers[question.response_id] || {};
    const saved = savedAnswers[question.response_id] || {};
    if ((local.answer_text || '').trim() === (saved.answer_text || '').trim()) return;
    setActionError('');
    saveResponse.mutate(
      { responseId: question.response_id, payload: { answer_text: (local.answer_text || '').trim() } },
      {
        onSuccess: (data) =>
          setSavedAnswers((prev) => ({
            ...prev,
            [question.response_id]: {
              selected_option_id: data.selected_option_id || null,
              selected_option_label: data.selected_option_label || null,
              answer_text: data.answer_text || '',
            },
          })),
        onError: (err) => setActionError(getErrorMessage(err)),
      },
    );
  };

  const goTo = (next) => {
    if (next < 0 || next >= questions.length) return;
    persistTextOnBlur(current);
    setIndex(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const skipCurrent = () => {
    if (current.question_type === 'mcq') {
      setAnswer(current, { selected_option_id: null, selected_option_label: null });
      saveResponse.mutate(
        { responseId: current.response_id, payload: { selected_option_id: null } },
        {
          onSuccess: () =>
            setSavedAnswers((prev) => ({
              ...prev,
              [current.response_id]: { selected_option_id: null, selected_option_label: null, answer_text: '' },
            })),
          onError: (err) => setActionError(getErrorMessage(err)),
        },
      );
    } else {
      setAnswer(current, { answer_text: '' });
      saveResponse.mutate(
        { responseId: current.response_id, payload: { answer_text: '' } },
        {
          onSuccess: () =>
            setSavedAnswers((prev) => ({
              ...prev,
              [current.response_id]: { selected_option_id: null, selected_option_label: null, answer_text: '' },
            })),
          onError: (err) => setActionError(getErrorMessage(err)),
        },
      );
    }
    if (index < questions.length - 1) goTo(index + 1);
  };

  const submit = async () => {
    setSubmitting(true);
    setActionError('');
    try {
      for (const question of questions) {
        const local = localAnswers[question.response_id] || {};
        const saved = savedAnswers[question.response_id] || {};
        if (question.question_type === 'mcq') {
          if ((local.selected_option_id || null) !== (saved.selected_option_id || null)) {
            await persist(question, local);
          }
        } else if ((local.answer_text || '').trim() !== (saved.answer_text || '').trim()) {
          await persist(question, local);
        }
      }
      await submitTest.mutateAsync();
      setConfirmOpen(false);
      navigate(`/tests/${testId}/result`, { replace: true });
    } catch (err) {
      setActionError(getErrorMessage(err));
      setConfirmOpen(false);
    } finally {
      setSubmitting(false);
    }
  };

  const navigatorButtons = questions.map((question, i) => {
    const answered = isAnswerFilled(question, localAnswers[question.response_id]);
    return (
      <button
        key={question.response_id}
        type="button"
        onClick={() => goTo(i)}
        aria-label={`Question ${i + 1}${answered ? ', answered' : ', not answered'}`}
        aria-current={i === index ? 'step' : undefined}
        className={cn(
          'flex h-9 w-9 items-center justify-center rounded-xl border text-sm font-extrabold transition hover:scale-105',
          answered ? 'border-mint-500 bg-mint-50 text-mint-800' : 'border-line bg-white text-ink-muted',
          i === index && 'ring-2 ring-brand-500 ring-offset-2 ring-offset-white',
        )}
      >
        {i + 1}
      </button>
    );
  });

  return (
    <div className="mx-auto max-w-5xl animate-fade-up">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <Link
          to={test.chapter_id ? `/lessons/${test.chapter_id}` : '/lessons'}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back to lesson
        </Link>
        <span className="inline-flex items-center gap-1.5 rounded-full bg-sun-50 px-3 py-1 text-xs font-bold text-sun-700">
          <ClipboardList size={13} aria-hidden="true" /> Test Mode
        </span>
      </div>

      <div className="mb-5">
        <h1 className="text-xl leading-tight font-extrabold tracking-tight text-ink text-balance sm:text-2xl">
          {test.title}
        </h1>
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs font-semibold text-ink-muted">
          <span>
            {test.question_count} question{test.question_count === 1 ? '' : 's'}
          </span>
          <span className="inline-flex items-center gap-1">
            <CheckCircle2 size={13} className="text-mint-600" aria-hidden="true" /> {answeredCount} answered
          </span>
          <span className="inline-flex items-center gap-1">
            <Clock size={13} aria-hidden="true" /> Started{' '}
            {new Date(test.started_at).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
          </span>
        </div>
        <div className="mt-3">
          <ProgressBar value={progressPct} tone="mint" label="Questions answered" />
        </div>
      </div>

      {actionError && (
        <Alert tone="error" className="mb-4">
          {actionError}
        </Alert>
      )}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_270px]">
        <div className="min-w-0">
          {/* Mobile navigator */}
          <div className="mb-4 lg:hidden">
            <p className="mb-2 text-xs font-bold text-ink-muted">Jump to question</p>
            <div className="flex gap-2 overflow-x-auto pb-1">{navigatorButtons}</div>
          </div>

          <Card key={current.response_id} className="overflow-hidden animate-fade-up">
            <div className="border-b border-line bg-paper/60 px-5 py-4 sm:px-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold tracking-wide text-brand-700 uppercase">
                  Question {index + 1} of {questions.length}
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <QuestionTypeBadge type={current.question_type} />
                  <span className="rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-semibold text-ink-soft">
                    {current.marks} {current.marks === 1 ? 'mark' : 'marks'}
                  </span>
                  <DifficultyBadge difficulty={current.difficulty} />
                </div>
              </div>
              <h2 className="mt-3 text-lg leading-snug font-bold text-ink sm:text-xl">{current.prompt}</h2>
              {current.prompt_ta && (
                <p className="font-tamil mt-1.5 text-sm leading-relaxed text-ink-soft">{current.prompt_ta}</p>
              )}
            </div>

            <div className="px-5 py-5 sm:px-6 sm:py-6">
              {current.question_type === 'mcq' && (
                <div className="space-y-2.5" role="radiogroup" aria-label="Answer options">
                  {current.options.map((option) => {
                    const selected = currentAnswer.selected_option_id === option.id;
                    return (
                      <button
                        key={option.id}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        onClick={() => chooseOption(current, option)}
                        className={cn(
                          'flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-all duration-150 active:scale-[0.995]',
                          selected
                            ? 'border-brand-500 bg-brand-50/70 ring-2 ring-brand-100'
                            : 'border-line bg-white hover:border-brand-300 hover:bg-brand-50/30',
                        )}
                      >
                        <span
                          className={cn(
                            'mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full border text-xs font-extrabold',
                            selected
                              ? 'border-brand-600 bg-brand-600 text-white'
                              : 'border-line bg-paper text-ink-soft',
                          )}
                        >
                          {option.option_label}
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] leading-snug font-semibold text-ink">
                            {option.text_en}
                          </span>
                          {option.text_ta && (
                            <span className="font-tamil mt-0.5 block text-sm text-ink-soft">{option.text_ta}</span>
                          )}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {current.question_type === 'fill_blank' && (
                <div>
                  <label
                    htmlFor={`test-fill-${current.response_id}`}
                    className="mb-1.5 block text-sm font-bold text-ink"
                  >
                    Type the missing word or phrase
                  </label>
                  <Input
                    id={`test-fill-${current.response_id}`}
                    value={currentAnswer.answer_text || ''}
                    onChange={(event) => setAnswer(current, { answer_text: event.target.value })}
                    onBlur={() => persistTextOnBlur(current)}
                    placeholder="Your answer…"
                    autoComplete="off"
                    className="text-base"
                  />
                </div>
              )}

              {current.question_type === 'written' && (
                <div>
                  <label
                    htmlFor={`test-written-${current.response_id}`}
                    className="mb-1.5 block text-sm font-bold text-ink"
                  >
                    Write your answer{' '}
                    {current.marks === 2 ? '(2 marks — 2 or 3 sentences)' : '(4 marks — a short paragraph)'}
                  </label>
                  <textarea
                    id={`test-written-${current.response_id}`}
                    rows={6}
                    value={currentAnswer.answer_text || ''}
                    onChange={(event) => setAnswer(current, { answer_text: event.target.value })}
                    onBlur={() => persistTextOnBlur(current)}
                    placeholder="Write your answer here…"
                    className="w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm leading-relaxed text-ink placeholder:text-ink-muted/70 shadow-sm transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none"
                  />
                  <p className="mt-1.5 text-xs text-ink-muted">
                    Written answers are not auto-scored. After submitting, compare your answer with the model answer and
                    assess yourself.
                  </p>
                </div>
              )}

              <p className="mt-4 text-[11px] text-ink-muted">
                Your answers save automatically. Correct answers and explanations appear only after you submit.
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line bg-paper/40 px-5 py-4 sm:px-6">
              <Button variant="secondary" onClick={() => goTo(index - 1)} disabled={index === 0}>
                <ArrowLeft size={16} aria-hidden="true" /> Previous
              </Button>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="ghost" size="sm" onClick={skipCurrent} disabled={saveResponse.isPending}>
                  <SkipForward size={15} aria-hidden="true" /> Skip
                </Button>
                {index < questions.length - 1 ? (
                  <Button onClick={() => goTo(index + 1)}>
                    Next <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                ) : (
                  <Button variant="success" onClick={() => setConfirmOpen(true)}>
                    <Send size={15} aria-hidden="true" /> Submit test
                  </Button>
                )}
              </div>
            </div>
          </Card>
        </div>

        {/* Desktop navigator */}
        <aside className="hidden lg:block">
          <Card className="sticky top-24 p-5">
            <h2 className="text-sm font-extrabold text-ink">Questions</h2>
            <p className="mt-1 text-xs text-ink-muted">
              {answeredCount} answered · {unansweredCount} left
            </p>
            <div className="mt-4 grid grid-cols-5 gap-2">{navigatorButtons}</div>
            <div className="mt-4 space-y-1.5 border-t border-dashed border-line pt-3 text-[11px] font-medium text-ink-muted">
              <p className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-mint-500 bg-mint-50" /> Answered
              </p>
              <p className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border border-line bg-white" /> Not answered
              </p>
              <p className="flex items-center gap-2">
                <span className="h-3 w-3 rounded border-2 border-brand-500" /> Current
              </p>
            </div>
            <Button variant="success" className="mt-5 w-full" onClick={() => setConfirmOpen(true)}>
              <Send size={15} aria-hidden="true" /> Submit test
            </Button>
            <p className="mt-2.5 flex items-start gap-1.5 text-[11px] leading-relaxed text-ink-muted">
              <AlertCircle size={12} className="mt-0.5 shrink-0" aria-hidden="true" />
              You cannot change answers after submitting.
            </p>
          </Card>
        </aside>
      </div>

      {/* Mobile submit */}
      <div className="mt-5 lg:hidden">
        <Button variant="success" size="lg" className="w-full" onClick={() => setConfirmOpen(true)}>
          <Send size={16} aria-hidden="true" /> Submit test
        </Button>
      </div>

      <Modal
        open={confirmOpen}
        onClose={submitting ? undefined : () => setConfirmOpen(false)}
        title="Submit your test?"
        description="Once submitted, your answers cannot be changed."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setConfirmOpen(false)} disabled={submitting}>
              Keep working
            </Button>
            <Button variant="success" onClick={submit} loading={submitting}>
              Submit test
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm text-ink-soft">
          <p>
            You have answered <strong className="text-ink">{answeredCount}</strong> of{' '}
            <strong className="text-ink">{questions.length}</strong> questions.
            {unansweredCount > 0 && (
              <>
                {' '}
                <span className="font-semibold text-sun-700">
                  {unansweredCount} question{unansweredCount === 1 ? '' : 's'} will be left unanswered.
                </span>
              </>
            )}
          </p>
          <p>
            After submitting you will see the correct answers, every option explanation (English &amp; Tamil), and model
            answers.
          </p>
          {writtenCount > 0 && (
            <p className="rounded-xl bg-brand-50 px-3 py-2 text-xs text-brand-800">
              Written answers are not given automatic marks. You will compare them with model answers and mark “Got it”
              or “Need more practice”.
            </p>
          )}
        </div>
      </Modal>
    </div>
  );
}
