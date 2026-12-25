import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  History,
  LineChart,
  PenLine,
  Sparkles,
  Target,
  TrendingUp,
} from 'lucide-react';

import { useProgress } from '../../features/progress/hooks';
import { usePracticeSummary } from '../../features/practice/hooks';
import { flushAttempts } from '../../utils/practiceSync';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageLoader,
  ProgressBar,
  StatCard,
} from '../../components/ui';
import { ACTIVITY_LABELS, RESULT_LABELS, formatDate, formatRelative, formatScore } from '../../utils/format';
import { cn } from '../../utils/cn';

function ActivityIcon({ activity }) {
  if (activity.activity_type === 'test_submitted') {
    return <ClipboardList size={15} className="text-sun-600" aria-hidden="true" />;
  }
  if (activity.activity_type === 'written_reveal' || activity.activity_type === 'written_self_assess') {
    return <PenLine size={15} className="text-brand-600" aria-hidden="true" />;
  }
  return activity.result === 'correct' ? (
    <CheckCircle2 size={15} className="text-mint-600" aria-hidden="true" />
  ) : (
    <Target size={15} className="text-rose-500" aria-hidden="true" />
  );
}

function ActivityRow({ activity }) {
  const positive = ['correct', 'got_it', 'completed'].includes(activity.result);
  const negative = ['incorrect', 'need_practice'].includes(activity.result);
  return (
    <li className="flex items-start gap-3 py-3">
      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-paper-deep">
        <ActivityIcon activity={activity} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink">
          {ACTIVITY_LABELS[activity.activity_type] || activity.activity_type}
          <span
            className={cn(
              'ml-2 text-xs font-bold',
              positive && 'text-mint-700',
              negative && 'text-rose-700',
              !positive && !negative && 'text-brand-700',
            )}
          >
            {RESULT_LABELS[activity.result] || activity.result}
          </span>
        </p>
        <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-soft">
          {activity.question_prompt || activity.chapter_title || 'Study activity'}
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 text-[11px] text-ink-muted">
          {activity.chapter_title && activity.question_prompt && activity.activity_type !== 'test_submitted' && (
            <span>{activity.chapter_title}</span>
          )}
          <span>{formatRelative(activity.created_at)}</span>
        </div>
      </div>
      {activity.chapter_id && activity.activity_type !== 'test_submitted' && (
        <Link
          to={`/lessons/${activity.chapter_id}`}
          className="mt-1 shrink-0 rounded-lg p-1.5 text-ink-muted hover:bg-paper-deep hover:text-brand-700"
          aria-label="Open lesson"
        >
          <ArrowRight size={15} aria-hidden="true" />
        </Link>
      )}
    </li>
  );
}

export default function ProgressPage() {
  const queryClient = useQueryClient();
  const query = useProgress();
  const practiceQuery = usePracticeSummary();

  useEffect(() => {
    flushAttempts().then(() => {
      queryClient.invalidateQueries({ queryKey: ['practice', 'summary'] });
      queryClient.invalidateQueries({ queryKey: ['practice', 'lessons'] });
    });
  }, [queryClient]);

  if (query.isLoading) return <PageLoader label="Calculating your progress…" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;

  const progress = query.data;
  const practice = practiceQuery.data;
  const hasActivity =
    progress.chapters_studied > 0 ||
    progress.questions_learned > 0 ||
    progress.questions_needing_practice > 0 ||
    progress.tests_completed > 0 ||
    progress.tests_in_progress > 0 ||
    progress.recent_activity.length > 0;

  return (
    <div className="space-y-6 animate-fade-up sm:space-y-8">
      <PageHeader
        eyebrow="My Progress"
        title="Look how far you’ve come"
        description="Your learning is tracked question by question. Objective scores and written self-checks are always shown separately."
      />

      {practice &&
        (practice.total_attempts > 0 || practice.synonyms_attempts > 0 || practice.spelling_attempts > 0) &&
        (() => {
          const grandTotal =
            practice.total_attempts || (practice.synonyms_attempts || 0) + (practice.spelling_attempts || 0);
          const grandCorrect =
            practice.total_correct || (practice.synonyms_correct || 0) + (practice.spelling_correct || 0);
          const grandWrong = practice.total_wrong ?? Math.max(0, grandTotal - grandCorrect);
          const testTotal = practice.synonym_test_attempts ?? practice.synonyms_attempts ?? 0;
          const testCorrect = practice.synonym_test_correct ?? practice.synonyms_correct ?? 0;
          const testWrong = practice.synonym_test_wrong ?? Math.max(0, testTotal - testCorrect);
          const matchTotal = practice.match_attempts ?? 0;
          const matchCorrect = practice.match_correct ?? 0;
          const matchWrong = practice.match_wrong ?? Math.max(0, matchTotal - matchCorrect);
          const spTotal = practice.spelling_attempts ?? 0;
          const spCorrect = practice.spelling_correct ?? 0;
          const spWrong = practice.spelling_wrong ?? Math.max(0, spTotal - spCorrect);
          return (
            <Card className="p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-ink">Your Practice Score</h2>
                  <p className="font-tamil text-xs text-ink-soft">நீங்கள் பதிலளித்த மொத்த சரியான மற்றும் தவறான கேள்விகள்</p>
                </div>
                <div className="flex gap-2">
                  <Link to="/synonyms">
                    <Button size="sm" variant="secondary">
                      Practise Synonyms
                    </Button>
                  </Link>
                  <Link to="/spelling">
                    <Button size="sm" variant="secondary">
                      Type Synonym
                    </Button>
                  </Link>
                </div>
              </div>

              {/* Simple kid-friendly grand totals */}
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
                <div className="rounded-2xl border border-brand-200 bg-brand-50/70 p-4 text-center shadow-[0_1px_2px_rgba(24,28,39,0.04)]">
                  <p className="text-3xl font-extrabold tabular-nums text-brand-800">{grandTotal}</p>
                  <p className="mt-0.5 text-[11px] font-bold tracking-wide text-brand-700 uppercase">Answered</p>
                </div>
                <div className="rounded-2xl border border-mint-200 bg-mint-50 p-4 text-center shadow-[0_1px_2px_rgba(24,28,39,0.04)]">
                  <p className="text-3xl font-extrabold tabular-nums text-mint-700">{grandCorrect}</p>
                  <p className="mt-0.5 text-[11px] font-bold tracking-wide text-mint-800 uppercase">✓ Correct</p>
                </div>
                <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-center shadow-[0_1px_2px_rgba(24,28,39,0.04)]">
                  <p className="text-3xl font-extrabold tabular-nums text-rose-600">{grandWrong}</p>
                  <p className="mt-0.5 text-[11px] font-bold tracking-wide text-rose-700 uppercase">✗ Wrong</p>
                </div>
              </div>

              {/* Simple per-mode breakdown */}
              <div className="mt-4 grid gap-3 sm:grid-cols-3">
                <div className="rounded-2xl border border-line bg-paper/70 p-3.5">
                  <p className="text-xs font-extrabold text-ink">Synonyms Test</p>
                  <p className="mt-1.5 text-base font-extrabold tabular-nums text-ink">
                    <span className="text-mint-700">✓ {testCorrect}</span>
                    <span className="mx-2 text-line">|</span>
                    <span className="text-rose-600">✗ {testWrong}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-ink-muted">{testTotal} answered</p>
                </div>
                <div className="rounded-2xl border border-line bg-paper/70 p-3.5">
                  <p className="text-xs font-extrabold text-ink">Match Words</p>
                  <p className="mt-1.5 text-base font-extrabold tabular-nums text-ink">
                    <span className="text-mint-700">✓ {matchCorrect}</span>
                    <span className="mx-2 text-line">|</span>
                    <span className="text-rose-600">✗ {matchWrong}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-ink-muted">{matchTotal} matched</p>
                </div>
                <div className="rounded-2xl border border-line bg-paper/70 p-3.5">
                  <p className="text-xs font-extrabold text-ink">Type Synonym</p>
                  <p className="mt-1.5 text-base font-extrabold tabular-nums text-ink">
                    <span className="text-mint-700">✓ {spCorrect}</span>
                    <span className="mx-2 text-line">|</span>
                    <span className="text-rose-600">✗ {spWrong}</span>
                  </p>
                  <p className="mt-0.5 text-[11px] font-semibold text-ink-muted">{spTotal} typed</p>
                </div>
              </div>

              {practice.weak_words?.length > 0 && (
                <div className="mt-4">
                  <p className="text-xs font-bold text-ink-muted">Words to practise again:</p>
                  <div className="mt-1.5 flex flex-wrap gap-2">
                    {practice.weak_words.map((w) => (
                      <Badge key={w.word_id} tone="rose">
                        {w.word} ({w.wrong_count}×)
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
            </Card>
          );
        })()}

      {progress.chapters_available === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No published lessons yet"
          description="Once your administrator publishes lessons and questions, your progress will start appearing here."
        />
      ) : (
        <>
          {/* Overview stats */}
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            <StatCard
              label="Chapters studied"
              value={`${progress.chapters_studied}/${progress.chapters_available}`}
              icon={BookOpen}
              tone="brand"
            />
            <StatCard
              label="Questions learned"
              value={progress.questions_learned}
              hint={`${progress.total_published_questions} questions available`}
              icon={CheckCircle2}
              tone="mint"
            />
            <StatCard
              label="Need more practice"
              value={progress.questions_needing_practice}
              hint="Revisit these soon"
              icon={Target}
              tone="rose"
            />
            <StatCard
              label="Tests completed"
              value={progress.tests_completed}
              hint={
                progress.tests_in_progress > 0
                  ? `${progress.tests_in_progress} test in progress`
                  : 'Objective + written self-check'
              }
              icon={ClipboardList}
              tone="sun"
            />
          </div>

          {/* Accuracy & scores */}
          <div className="grid gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <div className="mb-4 flex items-center justify-between">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-ink">
                  <TrendingUp size={17} className="text-brand-600" aria-hidden="true" /> Objective accuracy
                </h2>
                <span className="text-[11px] font-semibold text-ink-muted">Study Mode + submitted tests</span>
              </div>
              <div className="space-y-4">
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-semibold text-ink">MCQ</span>
                    <span className="font-bold text-ink">
                      {progress.mcq_accuracy === null ? 'No answers yet' : `${progress.mcq_accuracy}%`}
                      {progress.mcq_answered > 0 && (
                        <span className="ml-1.5 text-xs font-medium text-ink-muted">
                          ({progress.mcq_correct}/{progress.mcq_answered})
                        </span>
                      )}
                    </span>
                  </div>
                  <ProgressBar
                    value={progress.mcq_accuracy ?? 0}
                    tone={(progress.mcq_accuracy ?? 0) >= 60 ? 'mint' : 'sun'}
                    label="MCQ accuracy"
                  />
                </div>
                <div>
                  <div className="mb-1.5 flex items-center justify-between text-sm">
                    <span className="font-semibold text-ink">Fill in the blanks</span>
                    <span className="font-bold text-ink">
                      {progress.fill_blank_accuracy === null ? 'No answers yet' : `${progress.fill_blank_accuracy}%`}
                      {progress.fill_blank_answered > 0 && (
                        <span className="ml-1.5 text-xs font-medium text-ink-muted">
                          ({progress.fill_blank_correct}/{progress.fill_blank_answered})
                        </span>
                      )}
                    </span>
                  </div>
                  <ProgressBar
                    value={progress.fill_blank_accuracy ?? 0}
                    tone={(progress.fill_blank_accuracy ?? 0) >= 60 ? 'mint' : 'sun'}
                    label="Fill in the blanks accuracy"
                  />
                </div>
              </div>
            </Card>

            <Card className="p-5">
              <h2 className="mb-4 flex items-center gap-2 text-base font-extrabold text-ink">
                <Target size={17} className="text-sun-600" aria-hidden="true" /> Test performance
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-2xl bg-paper p-3.5">
                  <p className="text-[11px] font-bold tracking-wide text-ink-muted uppercase">Best score</p>
                  <p className="mt-1 text-2xl font-extrabold text-ink">
                    {progress.best_score === null ? '—' : `${Math.round(progress.best_score)}%`}
                  </p>
                </div>
                <div className="rounded-2xl bg-paper p-3.5">
                  <p className="text-[11px] font-bold tracking-wide text-ink-muted uppercase">Average score</p>
                  <p className="mt-1 text-2xl font-extrabold text-ink">
                    {progress.average_score === null ? '—' : `${Math.round(progress.average_score)}%`}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                Test scores include only auto-scored objective questions (MCQs and fill-in-the-blanks).
              </p>
            </Card>
          </div>

          {/* Written self-assessment - separate */}
          <Card className="border-sun-200 bg-sun-50/50 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-sun-600 ring-1 ring-sun-200">
                  <PenLine size={19} aria-hidden="true" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-ink">Written answers — your self-check</h2>
                  <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-ink-soft">
                    Written answers are never given automatic marks. This is your own “Got it / Need more practice”
                    count, kept separate from objective scores.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <div className="rounded-xl bg-white px-3.5 py-2 text-center ring-1 ring-mint-200">
                  <p className="text-lg font-extrabold text-mint-700">{progress.written_self_assessment.got_it}</p>
                  <p className="text-[10px] font-bold tracking-wide text-ink-muted uppercase">Got it</p>
                </div>
                <div className="rounded-xl bg-white px-3.5 py-2 text-center ring-1 ring-rose-200">
                  <p className="text-lg font-extrabold text-rose-700">
                    {progress.written_self_assessment.need_practice}
                  </p>
                  <p className="text-[10px] font-bold tracking-wide text-ink-muted uppercase">Practise</p>
                </div>
              </div>
            </div>
          </Card>

          {!hasActivity && (
            <EmptyState
              icon={Sparkles}
              title="You haven’t started learning yet"
              description="Open a lesson and answer your first question — your progress, accuracy and activity will appear here."
              action={
                <Link to="/lessons">
                  <Button>
                    Start with a lesson <ArrowRight size={16} aria-hidden="true" />
                  </Button>
                </Link>
              }
            />
          )}

          {hasActivity && (
            <div className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
              {/* Chapter progress */}
              <section>
                <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold tracking-tight text-ink sm:text-lg">
                  <LineChart size={18} className="text-brand-600" aria-hidden="true" /> Chapter progress
                </h2>
                <Card className="divide-y divide-line">
                  {progress.chapter_progress.map((chapter) => {
                    const pct = chapter.total_questions
                      ? Math.round((chapter.learned / chapter.total_questions) * 100)
                      : 0;
                    return (
                      <div key={chapter.chapter_id} className="p-4 sm:p-5">
                        <div className="flex items-start justify-between gap-3">
                          <Link to={`/lessons/${chapter.chapter_id}`} className="min-w-0 flex-1 group">
                            <p className="truncate text-[11px] font-semibold text-ink-muted">
                              {chapter.textbook_title}
                            </p>
                            <p className="mt-0.5 text-sm font-bold text-ink group-hover:text-brand-700">
                              Unit {chapter.chapter_number}: {chapter.title}
                            </p>
                          </Link>
                          {chapter.studied ? (
                            <Badge tone={chapter.needs_practice > 0 ? 'sun' : 'mint'}>
                              {chapter.needs_practice > 0 ? `${chapter.needs_practice} to practise` : 'On track'}
                            </Badge>
                          ) : (
                            <Badge tone="neutral">Not started</Badge>
                          )}
                        </div>
                        <div className="mt-3 flex items-center gap-3">
                          <ProgressBar
                            value={pct}
                            tone={chapter.needs_practice > 0 ? 'sun' : 'mint'}
                            className="flex-1"
                            label={`Progress for ${chapter.title}`}
                          />
                          <span className="shrink-0 text-[11px] font-bold text-ink-muted">
                            {chapter.learned}/{chapter.total_questions} learned
                          </span>
                        </div>
                        {chapter.last_studied_at && (
                          <p className="mt-2 text-[11px] text-ink-muted">
                            Last studied {formatRelative(chapter.last_studied_at)}
                          </p>
                        )}
                      </div>
                    );
                  })}
                </Card>
              </section>

              {/* Recent activity */}
              <section>
                <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold tracking-tight text-ink sm:text-lg">
                  <History size={18} className="text-sun-600" aria-hidden="true" /> Recent activity
                </h2>
                <Card className="p-4 sm:p-5">
                  {progress.recent_activity.length === 0 ? (
                    <p className="py-6 text-center text-sm text-ink-muted">No recent activity yet.</p>
                  ) : (
                    <ul className="divide-y divide-dashed divide-line">
                      {progress.recent_activity.map((activity) => (
                        <ActivityRow key={activity.id + activity.activity_type} activity={activity} />
                      ))}
                    </ul>
                  )}
                </Card>
              </section>
            </div>
          )}

          {/* Test history */}
          {progress.recent_tests.length > 0 && (
            <section>
              <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold tracking-tight text-ink sm:text-lg">
                <ClipboardList size={18} className="text-sun-600" aria-hidden="true" /> Test history
              </h2>
              <Card className="divide-y divide-line">
                {progress.recent_tests.map((test) => {
                  const pct =
                    test.max_objective_marks && test.max_objective_marks > 0 && test.objective_score !== null
                      ? Math.round((test.objective_score / test.max_objective_marks) * 100)
                      : null;
                  return (
                    <div
                      key={test.id}
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="truncate text-sm font-bold text-ink">{test.title}</p>
                          <Badge tone={test.status === 'submitted' ? 'mint' : 'sun'}>
                            {test.status === 'submitted' ? 'Submitted' : 'In progress'}
                          </Badge>
                        </div>
                        <p className="mt-1 text-xs text-ink-muted">
                          {test.question_count} questions ·{' '}
                          {test.status === 'submitted'
                            ? `Submitted ${formatDate(test.submitted_at, { withTime: true })}`
                            : `Started ${formatRelative(test.started_at)}`}
                        </p>
                        {test.status === 'submitted' && (
                          <p className="mt-1 text-xs text-ink-soft">
                            Objective:{' '}
                            <strong className="text-ink">
                              {formatScore(test.objective_score, test.max_objective_marks)}
                            </strong>
                            {pct !== null && <span className="ml-1 font-semibold text-brand-700">({pct}%)</span>}
                            <span className="mx-1.5 text-line">|</span>
                            Written self-check:{' '}
                            <span className="font-semibold text-mint-700">{test.written_got_it} got it</span> ·{' '}
                            <span className="font-semibold text-rose-700">
                              {test.written_need_practice} to practise
                            </span>
                          </p>
                        )}
                      </div>
                      <Link
                        to={test.status === 'submitted' ? `/tests/${test.id}/result` : `/tests/${test.id}`}
                        className="shrink-0"
                      >
                        <Button variant={test.status === 'submitted' ? 'secondary' : 'primary'} size="sm">
                          {test.status === 'submitted' ? 'View result' : 'Resume test'}{' '}
                          <ArrowRight size={14} aria-hidden="true" />
                        </Button>
                      </Link>
                    </div>
                  );
                })}
              </Card>
            </section>
          )}
        </>
      )}
    </div>
  );
}
