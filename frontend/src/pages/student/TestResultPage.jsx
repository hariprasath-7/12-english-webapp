import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  KeyRound,
  LineChart,
  ListChecks,
  RotateCcw,
  Sparkles,
  XCircle,
} from 'lucide-react';

import { useSelfAssess, useTestResult } from '../../features/tests/hooks';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, PageLoader } from '../../components/ui';
import { BilingualBlock, DifficultyBadge, QuestionTypeBadge, ScoreRing } from '../../components/learning';
import { cn } from '../../utils/cn';
import { formatDate } from '../../utils/format';
import { getErrorMessage } from '../../services/apiClient';

function ObjectiveMarks({ question }) {
  if (question.is_correct === true) {
    return (
      <Badge tone="mint">
        <CheckCircle2 size={12} aria-hidden="true" /> Correct · +{question.marks_awarded}{' '}
        {Number(question.marks_awarded) === 1 ? 'mark' : 'marks'}
      </Badge>
    );
  }
  if (question.is_correct === false) {
    return (
      <Badge tone="rose">
        <XCircle size={12} aria-hidden="true" /> Incorrect
      </Badge>
    );
  }
  return <Badge tone="sun">Not answered</Badge>;
}

function McqReview({ question }) {
  return (
    <div className="space-y-3">
      <div className="space-y-2.5">
        {question.options.map((option) => {
          const isCorrect = option.is_correct;
          const isYours = option.id === question.selected_option_id;
          return (
            <div
              key={option.id}
              className={cn(
                'rounded-2xl border p-4',
                isCorrect
                  ? 'border-mint-200 bg-mint-50/50'
                  : isYours
                    ? 'border-rose-200 bg-rose-50/40'
                    : 'border-line bg-paper/50',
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
                {isYours && <Badge tone={isCorrect ? 'mint' : 'rose'}>Your answer</Badge>}
                {isYours && isCorrect && <CheckCircle2 size={16} className="text-mint-600" aria-hidden="true" />}
              </div>
              {option.text_ta && <p className="font-tamil mt-1 text-sm text-ink-soft">{option.text_ta}</p>}
              <div className="mt-2.5 space-y-1.5">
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
            </div>
          );
        })}
      </div>
      {(question.explanation_en || question.explanation_ta) && (
        <div>
          <p className="mb-2 text-xs font-bold tracking-wide text-ink-muted uppercase">Answer explanation</p>
          <BilingualBlock english={question.explanation_en} tamil={question.explanation_ta} />
        </div>
      )}
    </div>
  );
}

function FillReview({ question }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div
          className={cn(
            'rounded-2xl border p-4',
            question.is_correct ? 'border-mint-200 bg-mint-50/60' : 'border-rose-200 bg-rose-50/50',
          )}
        >
          <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">Your answer</p>
          <p className="mt-1 text-sm font-semibold text-ink">{question.answer_text || '— (not answered)'}</p>
        </div>
        <div className="rounded-2xl border border-mint-200 bg-mint-50/60 p-4">
          <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">
            Accepted answer{question.accepted_answers.length > 1 ? 's' : ''}
          </p>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {question.accepted_answers.map((answer) => (
              <span
                key={answer}
                className="rounded-lg border border-mint-200 bg-white px-2.5 py-1 text-sm font-semibold text-mint-800"
              >
                {answer}
              </span>
            ))}
          </div>
        </div>
      </div>
      <BilingualBlock english={question.explanation_en} tamil={question.explanation_ta} />
    </div>
  );
}

function WrittenReview({ question, onSelfAssess, pendingId, error }) {
  const active = question.self_assessment;
  const pending = pendingId === question.response_id;
  return (
    <div className="space-y-4">
      <div className="rounded-2xl border border-line bg-paper/60 p-4">
        <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">Your answer</p>
        <p className="mt-1.5 text-sm leading-relaxed whitespace-pre-wrap text-ink">
          {question.answer_text || '— (not answered)'}
        </p>
      </div>

      <div className="rounded-2xl border border-brand-100 bg-brand-50/40 p-4 sm:p-5">
        <p className="mb-3 flex items-center gap-1.5 text-sm font-extrabold text-ink">
          <BookOpen size={16} className="text-brand-600" aria-hidden="true" /> Model answer
        </p>
        <BilingualBlock
          english={question.model_answer_en}
          tamil={question.model_answer_ta}
          englishLabel="Model answer — simple English"
          tamilLabel="மாதிரி விடை — தமிழில்"
        />
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {question.keywords?.length > 0 && (
          <div className="rounded-2xl border border-sun-200 bg-sun-50/60 p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-sun-700 uppercase">
              <KeyRound size={13} aria-hidden="true" /> Important keywords
            </p>
            <div className="flex flex-wrap gap-2">
              {question.keywords.map((keyword) => (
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
        {question.expected_points?.length > 0 && (
          <div className="rounded-2xl border border-mint-200 bg-mint-50/60 p-4">
            <p className="mb-2 flex items-center gap-1.5 text-xs font-bold tracking-wide text-mint-800 uppercase">
              <ListChecks size={13} aria-hidden="true" /> Expected answer points
            </p>
            <ul className="space-y-1.5">
              {question.expected_points.map((point) => (
                <li key={point} className="flex items-start gap-2 text-sm leading-snug text-ink">
                  <CheckCircle2 size={15} className="mt-0.5 shrink-0 text-mint-600" aria-hidden="true" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      <BilingualBlock english={question.explanation_en} tamil={question.explanation_ta} />

      <div className="rounded-2xl border border-line bg-white p-4 sm:p-5">
        <p className="text-sm font-extrabold text-ink">Self-check your written answer</p>
        <p className="mt-1 text-xs leading-relaxed text-ink-muted">
          This is your own assessment. It is kept separate from the objective score and helps your progress page show
          what needs practice.
        </p>
        <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
          <button
            type="button"
            disabled={pending}
            onClick={() => onSelfAssess(question.response_id, 'got_it')}
            className={cn(
              'flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition disabled:opacity-60',
              active === 'got_it'
                ? 'border-mint-600 bg-mint-600 text-white'
                : 'border-mint-200 bg-white text-mint-800 hover:bg-mint-50',
            )}
          >
            {pending ? 'Saving…' : <CheckCircle2 size={17} aria-hidden="true" />} Got it
          </button>
          <button
            type="button"
            disabled={pending}
            onClick={() => onSelfAssess(question.response_id, 'need_practice')}
            className={cn(
              'flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-sm font-bold transition disabled:opacity-60',
              active === 'need_practice'
                ? 'border-sun-500 bg-sun-400 text-ink'
                : 'border-sun-200 bg-white text-sun-700 hover:bg-sun-50',
            )}
          >
            {pending ? 'Saving…' : <Sparkles size={17} aria-hidden="true" />} Need more practice
          </button>
        </div>
        {active && (
          <p className="mt-2.5 text-xs font-semibold text-ink-soft">
            Saved: {active === 'got_it' ? 'Got it ✓' : 'Need more practice — it’s in your progress list to revisit.'}
          </p>
        )}
        {error && (
          <Alert tone="error" className="mt-3">
            {error}
          </Alert>
        )}
      </div>
    </div>
  );
}

export default function TestResultPage() {
  const { testId } = useParams();
  const query = useTestResult(testId);
  const selfAssess = useSelfAssess(testId);
  const [pendingId, setPendingId] = useState('');
  const [assessError, setAssessError] = useState('');
  const [errorFor, setErrorFor] = useState('');

  const handleSelfAssess = (responseId, value) => {
    setPendingId(responseId);
    setAssessError('');
    setErrorFor('');
    selfAssess.mutate(
      { responseId, selfAssessment: value },
      {
        onSuccess: () => setPendingId(''),
        onError: (err) => {
          setPendingId('');
          setAssessError(getErrorMessage(err));
          setErrorFor(responseId);
        },
      },
    );
  };

  if (query.isLoading) return <PageLoader label="Loading your results…" />;
  if (query.isError) {
    const notSubmitted = query.error?.status === 409;
    return (
      <div className="mx-auto max-w-xl space-y-4">
        <Link
          to="/lessons"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Lessons
        </Link>
        {notSubmitted ? (
          <EmptyState
            icon={ClipboardList}
            title="This test has not been submitted yet"
            description="Submit the test first to see the correct answers, explanations and your score."
            action={
              <Link to={`/tests/${testId}`}>
                <Button>Open the test</Button>
              </Link>
            }
          />
        ) : (
          <ErrorState error={query.error} onRetry={query.refetch} />
        )}
      </div>
    );
  }

  const result = query.data;
  const summary = result.summary;
  const hasObjective = (result.max_objective_marks || 0) > 0;

  return (
    <div className="mx-auto max-w-4xl space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          to={result.chapter_id ? `/lessons/${result.chapter_id}` : '/lessons'}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Back to lesson
        </Link>
        <span className="text-xs font-semibold text-ink-muted">
          Submitted {formatDate(result.submitted_at, { withTime: true })}
        </span>
      </div>

      <div>
        <p className="text-xs font-bold tracking-[0.14em] text-brand-600 uppercase">Test results</p>
        <h1 className="mt-1 text-2xl leading-tight font-extrabold tracking-tight text-ink text-balance sm:text-3xl">
          {result.title}
        </h1>
      </div>

      {/* Score hero */}
      <Card className="overflow-hidden">
        <div className="grid gap-6 p-5 sm:p-7 lg:grid-cols-[auto_1fr] lg:items-center">
          <div className="flex justify-center">
            <ScoreRing
              percentage={hasObjective ? result.objective_percentage : null}
              label={hasObjective ? 'Objective score' : 'No objective score'}
            />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="text-lg font-extrabold text-ink">
                {hasObjective
                  ? `You scored ${Number(result.objective_score)} out of ${Number(result.max_objective_marks)} marks`
                  : 'No objective questions in this test'}
              </h2>
              {hasObjective && (
                <Badge
                  tone={result.objective_percentage >= 75 ? 'mint' : result.objective_percentage >= 40 ? 'sun' : 'rose'}
                >
                  {Math.round(result.objective_percentage)}%
                </Badge>
              )}
            </div>
            <p className="mt-1.5 text-sm leading-relaxed text-ink-soft">
              MCQs and fill-in-the-blanks are scored automatically. Written answers are never auto-scored — use the
              model answers and your self-check below.
            </p>
            <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="rounded-xl bg-mint-50 px-3 py-2.5">
                <p className="text-[11px] font-bold tracking-wide text-mint-800 uppercase">Correct</p>
                <p className="text-xl font-extrabold text-mint-800">{summary.correct_count}</p>
              </div>
              <div className="rounded-xl bg-rose-50 px-3 py-2.5">
                <p className="text-[11px] font-bold tracking-wide text-rose-700 uppercase">Incorrect</p>
                <p className="text-xl font-extrabold text-rose-700">{summary.incorrect_count}</p>
              </div>
              <div className="rounded-xl bg-paper-deep px-3 py-2.5">
                <p className="text-[11px] font-bold tracking-wide text-ink-muted uppercase">Not answered</p>
                <p className="text-xl font-extrabold text-ink">{summary.unanswered_count}</p>
              </div>
              <div className="rounded-xl bg-brand-50 px-3 py-2.5">
                <p className="text-[11px] font-bold tracking-wide text-brand-700 uppercase">Written</p>
                <p className="text-xl font-extrabold text-brand-700">{summary.written_total}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {result.chapter_id && (
                <Link to={`/lessons/${result.chapter_id}`}>
                  <Button size="sm">
                    <RotateCcw size={14} aria-hidden="true" /> Try another test
                  </Button>
                </Link>
              )}
              <Link to="/progress">
                <Button variant="secondary" size="sm">
                  <LineChart size={14} aria-hidden="true" /> View my progress
                </Button>
              </Link>
              <Link to="/lessons">
                <Button variant="ghost" size="sm">
                  All lessons
                </Button>
              </Link>
            </div>
          </div>
        </div>

        {/* Objective breakdown + written self-assessment separate */}
        <div className="grid gap-px border-t border-line bg-line sm:grid-cols-2">
          <div className="bg-white px-5 py-4 sm:px-7">
            <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">Objective breakdown</p>
            <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-sm">
              <span className="font-semibold text-ink">
                MCQ:{' '}
                <span className="text-mint-700">
                  {summary.mcq_correct}/{summary.mcq_total}
                </span>
              </span>
              <span className="font-semibold text-ink">
                Fill in the blanks:{' '}
                <span className="text-mint-700">
                  {summary.fill_blank_correct}/{summary.fill_blank_total}
                </span>
              </span>
            </div>
          </div>
          <div className="bg-sun-50/40 px-5 py-4 sm:px-7">
            <p className="text-xs font-bold tracking-wide text-sun-700 uppercase">
              Written self-assessment · separate from score
            </p>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm font-semibold text-ink">
              <span>
                Got it: <span className="text-mint-700">{summary.written_got_it}</span>
              </span>
              <span>
                Need more practice: <span className="text-rose-700">{summary.written_need_practice}</span>
              </span>
              <span>
                Not checked yet: <span className="text-ink-muted">{summary.written_not_assessed}</span>
              </span>
            </div>
          </div>
        </div>
      </Card>

      {/* Review */}
      <section>
        <h2 className="mb-3 text-lg font-extrabold tracking-tight text-ink">Review every question</h2>
        {result.questions.length === 0 ? (
          <EmptyState icon={ClipboardList} title="No questions to show" />
        ) : (
          <div className="space-y-4">
            {result.questions.map((question, i) => (
              <Card key={question.response_id} className="overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-paper/50 px-5 py-3.5 sm:px-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-white text-xs font-extrabold text-brand-700 ring-1 ring-line">
                      {i + 1}
                    </span>
                    <QuestionTypeBadge type={question.question_type} />
                    <span className="rounded-full border border-line bg-white px-2.5 py-0.5 text-xs font-semibold text-ink-soft">
                      {question.marks} {question.marks === 1 ? 'mark' : 'marks'}
                    </span>
                    <DifficultyBadge difficulty={question.difficulty} />
                  </div>
                  {question.question_type !== 'written' ? (
                    <ObjectiveMarks question={question} />
                  ) : question.self_assessment ? (
                    <Badge tone={question.self_assessment === 'got_it' ? 'mint' : 'sun'}>
                      Self-check: {question.self_assessment === 'got_it' ? 'Got it' : 'Need more practice'}
                    </Badge>
                  ) : (
                    <Badge tone="neutral">Written · self-check below</Badge>
                  )}
                </div>
                <div className="space-y-4 px-5 py-5 sm:px-6">
                  <div>
                    <h3 className="text-base leading-snug font-bold text-ink">{question.prompt}</h3>
                    {question.prompt_ta && (
                      <p className="font-tamil mt-1 text-sm text-ink-soft">{question.prompt_ta}</p>
                    )}
                  </div>

                  {question.question_type === 'mcq' && <McqReview question={question} />}
                  {question.question_type === 'fill_blank' && <FillReview question={question} />}
                  {question.question_type === 'written' && (
                    <WrittenReview
                      question={question}
                      onSelfAssess={handleSelfAssess}
                      pendingId={pendingId}
                      error={errorFor === question.response_id ? assessError : ''}
                    />
                  )}

                  {question.source_reference && (
                    <p className="border-t border-dashed border-line pt-3 text-[11px] text-ink-muted">
                      Source: {question.source_reference}
                    </p>
                  )}
                </div>
              </Card>
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap justify-between gap-3">
        <Link to="/lessons">
          <Button variant="secondary">
            <ArrowLeft size={16} aria-hidden="true" /> Back to lessons
          </Button>
        </Link>
        <Link to="/progress">
          <Button>
            See my progress <LineChart size={16} aria-hidden="true" />
          </Button>
        </Link>
      </div>
      <p className="text-center text-[11px] text-ink-muted">
        Objective marks are automatic. Written self-assessment is stored separately from your score.
      </p>
    </div>
  );
}
