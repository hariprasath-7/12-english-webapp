import { Link } from 'react-router-dom';
import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  Flame,
  Headphones,
  Keyboard,
  LineChart,
  PlayCircle,
  Target,
} from 'lucide-react';

import { useAuth } from '../../features/auth/AuthContext';
import { useLessons } from '../../features/lessons/hooks';
import { useProgress } from '../../features/progress/hooks';
import { Button, Card, EmptyState, ErrorState, PageLoader, ProgressBar, StatCard } from '../../components/ui';
import { QUESTION_TYPE_SHORT } from '../../utils/format';

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

export default function DashboardPage() {
  const { user } = useAuth();
  const lessonsQuery = useLessons();
  const progressQuery = useProgress();

  const firstName = (user?.full_name || user?.email || 'there').split(/[ @]/)[0];
  const lessons = lessonsQuery.data || [];
  const progress = progressQuery.data;

  if (lessonsQuery.isLoading || progressQuery.isLoading) return <PageLoader label="Preparing your dashboard…" />;
  if (lessonsQuery.isError) return <ErrorState error={lessonsQuery.error} onRetry={lessonsQuery.refetch} />;

  const continueLesson =
    lessons.find((l) => l.progress.learned + l.progress.needs_practice + l.progress.learning > 0) || lessons[0];
  const continueStarted =
    continueLesson && continueLesson.progress.learned + continueLesson.progress.needs_practice > 0;
  const hasProgress =
    progress &&
    (progress.questions_learned > 0 || progress.questions_needing_practice > 0 || progress.tests_completed > 0);

  return (
    <div className="space-y-6 sm:space-y-8 animate-fade-up">
      {/* Hero */}
      <section className="relative overflow-hidden rounded-3xl bg-brand-700 px-5 py-6 text-white shadow-lift sm:px-8 sm:py-8">
        <div className="pointer-events-none absolute inset-0 bg-dots opacity-40" aria-hidden="true" />
        <div
          className="pointer-events-none absolute -top-16 -right-10 h-48 w-48 rounded-full bg-sun-400/20 blur-2xl"
          aria-hidden="true"
        />
        <div className="relative">
          <p className="font-tamil text-xs font-semibold text-sun-300 sm:text-sm">வணக்கம், {firstName}! 👋</p>
          <h1 className="mt-2 max-w-xl text-2xl leading-tight font-extrabold tracking-tight text-balance sm:text-3xl">
            {greeting()}, {firstName}. Let’s learn a little English today.
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-white/75">
            {continueLesson
              ? 'Small steps every day make English easy. Pick up from where you stopped, or start a fresh lesson.'
              : 'Your lessons will appear here as soon as your teacher publishes them.'}
          </p>

          {continueLesson && (
            <div className="mt-5 max-w-lg rounded-2xl border border-white/15 bg-white/10 p-4 backdrop-blur-sm">
              <p className="text-[11px] font-bold tracking-wide text-sun-300 uppercase">
                {continueStarted ? 'Continue learning' : 'Your first lesson'}
              </p>
              <p className="mt-1 text-base font-bold text-white">
                Unit {continueLesson.chapter_number}: {continueLesson.title}
              </p>
              <p className="mt-0.5 text-xs text-white/65">
                {continueLesson.question_counts.total} practice questions · {continueLesson.progress.learned} learned so
                far
              </p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link
                  to={`/lessons/${continueLesson.id}`}
                  className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-brand-700 shadow-sm transition hover:bg-brand-50"
                >
                  <PlayCircle size={17} aria-hidden="true" />
                  {continueStarted ? 'Continue lesson' : 'Start learning'}
                </Link>
                <Link
                  to={`/lessons/${continueLesson.id}/study`}
                  className="inline-flex items-center gap-2 rounded-xl border border-white/20 px-4 py-2.5 text-sm font-bold text-white transition hover:bg-white/10"
                >
                  Study Mode <ArrowRight size={16} aria-hidden="true" />
                </Link>
              </div>
            </div>
          )}

          {!continueLesson && !lessonsQuery.isLoading && (
            <div className="mt-5">
              <Button variant="secondary" size="sm" onClick={() => lessonsQuery.refetch()}>
                Refresh lessons
              </Button>
            </div>
          )}
        </div>
      </section>

      {/* Stats */}
      <section aria-labelledby="stats-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="stats-heading" className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
            Your learning so far
          </h2>
          <Link
            to="/progress"
            className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
          >
            Full progress <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          <StatCard
            label="Chapters studied"
            value={`${progress?.chapters_studied ?? 0}/${progress?.chapters_available ?? 0}`}
            icon={BookOpen}
            tone="brand"
          />
          <StatCard
            label="Questions learned"
            value={progress?.questions_learned ?? 0}
            hint={`${progress?.total_published_questions ?? 0} published in total`}
            icon={CheckCircle2}
            tone="mint"
          />
          <StatCard label="Tests completed" value={progress?.tests_completed ?? 0} icon={ClipboardList} tone="sun" />
          <StatCard
            label="Best test score"
            value={
              progress?.best_score !== null && progress?.best_score !== undefined
                ? `${Math.round(progress.best_score)}%`
                : '—'
            }
            hint={
              progress?.best_score === null || progress?.best_score === undefined
                ? 'No tests yet'
                : 'Objective questions only'
            }
            icon={Target}
            tone="rose"
          />
        </div>
      </section>

      {/* 4 Main Sections */}
      <section aria-labelledby="modes-heading">
        <h2 id="modes-heading" className="mb-3 text-base font-extrabold tracking-tight text-ink sm:text-lg">
          Choose what to practise
        </h2>
        <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
          <Link to="/lessons" className="group block">
            <Card className="h-full p-5 transition duration-150 group-hover:-translate-y-0.5 group-hover:border-brand-300 group-hover:shadow-lift">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600 ring-1 ring-brand-100">
                  <BookOpen size={24} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-extrabold text-ink">Study Materials</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                    Read lessons and learn answers in simple English and Tamil.
                  </p>
                </div>
              </div>
            </Card>
          </Link>
          <Link to="/synonyms" className="group block">
            <Card className="h-full p-5 transition duration-150 group-hover:-translate-y-0.5 group-hover:border-mint-300 group-hover:shadow-lift">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-mint-50 text-mint-700 ring-1 ring-mint-200">
                  <Headphones size={24} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-extrabold text-ink">Synonyms Practice</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                    Listen to words, match synonyms, and learn meanings.
                  </p>
                </div>
              </div>
            </Card>
          </Link>
          <Link to="/spelling" className="group block">
            <Card className="h-full p-5 transition duration-150 group-hover:-translate-y-0.5 group-hover:border-sun-300 group-hover:shadow-lift">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-sun-50 text-sun-700 ring-1 ring-sun-200">
                  <Keyboard size={24} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-extrabold text-ink">Type Synonym</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                    Type the right synonym for each word from Units 1–6 in sets of 5.
                  </p>
                </div>
              </div>
            </Card>
          </Link>
          <Link to={continueLesson ? `/lessons/${continueLesson.id}` : '/lessons'} className="group block">
            <Card className="h-full p-5 transition duration-150 group-hover:-translate-y-0.5 group-hover:border-rose-300 group-hover:shadow-lift">
              <div className="flex items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-rose-50 text-rose-600 ring-1 ring-rose-200">
                  <ClipboardList size={24} aria-hidden="true" />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-extrabold text-ink">Tests</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                    Answer questions prepared by your teacher and check your score.
                  </p>
                </div>
              </div>
            </Card>
          </Link>
        </div>
      </section>

      {/* Lessons preview */}
      <section aria-labelledby="lessons-heading">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="lessons-heading" className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
            Lessons for you
          </h2>
          {lessons.length > 0 && (
            <Link
              to="/lessons"
              className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
            >
              View all <ArrowRight size={13} aria-hidden="true" />
            </Link>
          )}
        </div>
        {lessons.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No lessons published yet"
            description="Your teacher is still preparing the chapters. Check back soon — lessons will appear here as soon as they are published."
          />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 sm:gap-4">
            {lessons.slice(0, 4).map((lesson) => {
              const total = lesson.question_counts.total || 0;
              const touched = lesson.progress.learned + lesson.progress.needs_practice + lesson.progress.learning;
              const pct = total ? Math.round((Math.min(touched, total) / total) * 100) : 0;
              return (
                <Link key={lesson.id} to={`/lessons/${lesson.id}`} className="block">
                  <Card className="h-full p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift">
                    <div className="flex items-start gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-paper-deep text-sm font-extrabold text-brand-700">
                        {lesson.chapter_number}
                      </span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-semibold text-ink-muted">{lesson.textbook_title}</p>
                        <h3 className="mt-0.5 line-clamp-2 text-sm font-bold text-ink">{lesson.title}</h3>
                        <div className="mt-2.5 flex flex-wrap gap-1.5 text-[11px] font-semibold text-ink-soft">
                          {lesson.question_counts.mcq > 0 && (
                            <span className="rounded-md bg-brand-50 px-2 py-0.5 text-brand-700">
                              {lesson.question_counts.mcq} {QUESTION_TYPE_SHORT.mcq}
                            </span>
                          )}
                          {lesson.question_counts.fill_blank > 0 && (
                            <span className="rounded-md bg-sun-50 px-2 py-0.5 text-sun-700">
                              {lesson.question_counts.fill_blank} {QUESTION_TYPE_SHORT.fill_blank}
                            </span>
                          )}
                          {lesson.question_counts.written > 0 && (
                            <span className="rounded-md bg-mint-50 px-2 py-0.5 text-mint-800">
                              {lesson.question_counts.written} {QUESTION_TYPE_SHORT.written}
                            </span>
                          )}
                        </div>
                        <div className="mt-3 flex items-center gap-2.5">
                          <ProgressBar
                            value={pct}
                            tone={lesson.progress.needs_practice > 0 ? 'sun' : 'brand'}
                            className="flex-1"
                            label={`Progress for ${lesson.title}`}
                          />
                          <span className="text-[11px] font-bold text-ink-muted">
                            {lesson.progress.learned}/{total || 0} learned
                          </span>
                        </div>
                      </div>
                    </div>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </section>

      {hasProgress && (progress?.questions_needing_practice > 0 || progress?.recent_activity?.length > 0) && (
        <section>
          <Link
            to="/progress"
            className="flex items-center justify-between gap-4 rounded-2xl border border-line bg-white px-5 py-4 shadow-soft transition hover:border-brand-200"
          >
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-50 text-rose-600">
                <Flame size={19} aria-hidden="true" />
              </span>
              <div>
                <p className="text-sm font-bold text-ink">
                  {progress.questions_needing_practice > 0
                    ? `${progress.questions_needing_practice} question${progress.questions_needing_practice === 1 ? '' : 's'} need more practice`
                    : 'See your recent learning activity'}
                </p>
                <p className="text-xs text-ink-muted">A quick review makes them stick.</p>
              </div>
            </div>
            <LineChart size={18} className="shrink-0 text-ink-muted" aria-hidden="true" />
          </Link>
        </section>
      )}
    </div>
  );
}
