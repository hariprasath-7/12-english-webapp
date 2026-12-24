import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  ClipboardList,
  FileText,
  Languages,
  PlayCircle,
  Target,
} from 'lucide-react';

import { useLesson } from '../../features/lessons/hooks';
import { useCreateTest } from '../../features/tests/hooks';
import { Alert, Button, Card, ErrorState, PageLoader, ProgressBar, Select } from '../../components/ui';
import { QUESTION_TYPE_SHORT, formatDate } from '../../utils/format';
import { getErrorMessage } from '../../services/apiClient';

function ContentSection({ section, index }) {
  const [showTamil, setShowTamil] = useState(false);
  const pageLabel =
    section.source_page_start && section.source_page_end && section.source_page_start !== section.source_page_end
      ? `Pages ${section.source_page_start}–${section.source_page_end}`
      : section.source_page_start
        ? `Page ${section.source_page_start}`
        : null;
  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-ink">
          <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-xs font-extrabold text-brand-700">
            {index + 1}
          </span>
          {section.title || `Reading section ${index + 1}`}
        </h3>
        <div className="flex items-center gap-2">
          {pageLabel && (
            <span className="rounded-lg bg-paper-deep px-2 py-1 text-[11px] font-semibold text-ink-muted">
              {pageLabel}
            </span>
          )}
          {section.content_ta && (
            <button
              type="button"
              onClick={() => setShowTamil((value) => !value)}
              className="inline-flex items-center gap-1 rounded-lg border border-sun-200 bg-sun-50 px-2 py-1 text-[11px] font-bold text-sun-700 hover:bg-sun-100"
            >
              <Languages size={12} aria-hidden="true" /> {showTamil ? 'Hide Tamil' : 'Show Tamil'}
            </button>
          )}
        </div>
      </div>
      <div className="lesson-text text-[15px] text-ink-soft">{section.content_en}</div>
      {showTamil && section.content_ta && (
        <div className="font-tamil mt-4 rounded-xl border border-sun-200 bg-sun-50/70 p-4 text-sm leading-relaxed whitespace-pre-wrap text-ink">
          {section.content_ta}
        </div>
      )}
    </Card>
  );
}

export default function ChapterDetailPage() {
  const { chapterId } = useParams();
  const navigate = useNavigate();
  const query = useLesson(chapterId);
  const createTest = useCreateTest();
  const [questionCount, setQuestionCount] = useState(null);
  const [testError, setTestError] = useState('');

  if (query.isLoading) return <PageLoader label="Opening lesson…" />;
  if (query.isError) {
    return (
      <div className="space-y-4">
        <Link
          to="/lessons"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" /> All lessons
        </Link>
        <ErrorState error={query.error} onRetry={query.refetch} />
      </div>
    );
  }

  const lesson = query.data;
  const counts = lesson.question_counts;
  const total = counts.total;
  const progress = lesson.progress;
  const touched = progress.learned + progress.needs_practice + progress.learning;
  const pct = total ? Math.round((Math.min(touched, total) / total) * 100) : 0;
  const maxQuestions = Math.min(10, total);
  const selectedCount = questionCount ?? Math.min(5, Math.max(1, total));
  const options = Array.from({ length: maxQuestions }, (_, i) => i + 1);

  const startTest = async () => {
    setTestError('');
    try {
      const session = await createTest.mutateAsync({
        chapter_id: lesson.id,
        question_count: Math.min(selectedCount, total),
      });
      navigate(`/tests/${session.id}`);
    } catch (error) {
      setTestError(getErrorMessage(error));
    }
  };

  return (
    <div className="space-y-6 animate-fade-up">
      <div>
        <Link
          to="/lessons"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" /> All lessons
        </Link>
      </div>

      {/* Header */}
      <section className="rounded-3xl border border-line bg-white p-5 shadow-soft sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg bg-brand-600 px-2.5 py-1 text-xs font-extrabold text-white">
                Unit {lesson.chapter_number}
              </span>
              <span className="text-xs font-semibold text-ink-muted">{lesson.textbook_title}</span>
              {lesson.edition && <span className="text-xs text-ink-muted">· {lesson.edition}</span>}
            </div>
            <h1 className="mt-3 text-2xl leading-tight font-extrabold tracking-tight text-ink text-balance sm:text-3xl">
              {lesson.title}
            </h1>
            {lesson.description && (
              <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft">{lesson.description}</p>
            )}
            <div className="mt-4 flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-muted">
              {lesson.start_page && (
                <span className="rounded-lg bg-paper-deep px-2.5 py-1">
                  Textbook{' '}
                  {lesson.start_page === lesson.end_page
                    ? `page ${lesson.start_page}`
                    : `pages ${lesson.start_page}–${lesson.end_page}`}
                </span>
              )}
              <span className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2.5 py-1 text-brand-700">
                {counts.mcq} {QUESTION_TYPE_SHORT.mcq}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-sun-50 px-2.5 py-1 text-sun-700">
                {counts.fill_blank} {QUESTION_TYPE_SHORT.fill_blank}
              </span>
              <span className="inline-flex items-center gap-1 rounded-lg bg-mint-50 px-2.5 py-1 text-mint-800">
                {counts.written} {QUESTION_TYPE_SHORT.written}
              </span>
            </div>
          </div>
        </div>

        {total > 0 && (
          <div className="mt-6 rounded-2xl bg-paper p-4">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs font-semibold text-ink-soft">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 size={14} className="text-mint-600" aria-hidden="true" />
                {progress.learned} learned
              </span>
              {progress.needs_practice > 0 && (
                <span className="text-rose-700">
                  {progress.needs_practice} need{progress.needs_practice === 1 ? 's' : ''} more practice
                </span>
              )}
              <span>
                {total} question{total === 1 ? '' : 's'} in this lesson
              </span>
            </div>
            <ProgressBar value={pct} tone={progress.needs_practice > 0 ? 'sun' : 'brand'} label="Lesson progress" />
          </div>
        )}
      </section>

      {/* Modes */}
      <section className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
              <BookOpen size={22} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-ink">Study Mode</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                Learn step by step. After every answer you’ll see why each option is right or wrong — in simple English
                and Tamil.
              </p>
            </div>
          </div>
          <div className="mt-5 flex-1" />
          <Link to={`/lessons/${lesson.id}/study`}>
            <Button size="lg" className="w-full" disabled={total === 0}>
              <PlayCircle size={18} aria-hidden="true" /> {total === 0 ? 'No questions yet' : 'Start Study Mode'}
            </Button>
          </Link>
        </Card>

        <Card className="flex flex-col p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sun-50 text-sun-600">
              <ClipboardList size={22} aria-hidden="true" />
            </span>
            <div>
              <h2 className="text-lg font-extrabold text-ink">Test Mode</h2>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
                Answer without hints. Objective questions are scored correctly; written answers are checked by you
                against the model answer.
              </p>
            </div>
          </div>
          <div className="mt-4 flex items-end gap-3">
            <div className="flex-1">
              <label htmlFor="question-count" className="mb-1 block text-xs font-bold text-ink-soft">
                Number of questions
              </label>
              <Select
                id="question-count"
                value={selectedCount}
                onChange={(event) => setQuestionCount(Number(event.target.value))}
                disabled={total === 0}
              >
                {options.map((n) => (
                  <option key={n} value={n}>
                    {n} question{n === 1 ? '' : 's'}
                  </option>
                ))}
              </Select>
            </div>
            <Button variant="sun" size="lg" onClick={startTest} loading={createTest.isPending} disabled={total === 0}>
              <Target size={18} aria-hidden="true" /> Start test
            </Button>
          </div>
          {testError && (
            <Alert tone="error" className="mt-3">
              {testError}
            </Alert>
          )}
        </Card>
      </section>

      {/* Reading content */}
      <section>
        <div className="mb-3 flex items-center gap-2">
          <FileText size={18} className="text-ink-muted" aria-hidden="true" />
          <h2 className="text-lg font-extrabold tracking-tight text-ink">Lesson reading</h2>
        </div>
        {lesson.content.length === 0 ? (
          <Card className="p-6 text-sm text-ink-soft">
            Reading material for this lesson has not been added yet. You can still practise with the questions in Study
            Mode.
          </Card>
        ) : (
          <div className="space-y-4">
            {lesson.content.map((section, index) => (
              <ContentSection key={section.id} section={section} index={index} />
            ))}
          </div>
        )}
      </section>

      <div className="flex flex-wrap justify-between gap-3 pt-2">
        <Link to="/lessons">
          <Button variant="secondary">
            <ArrowLeft size={16} aria-hidden="true" /> Back to lessons
          </Button>
        </Link>
        {total > 0 && (
          <Link to={`/lessons/${lesson.id}/study`}>
            <Button>
              Go to Study Mode <ArrowRight size={16} aria-hidden="true" />
            </Button>
          </Link>
        )}
      </div>
      <p className="text-center text-[11px] text-ink-muted">
        Lesson published with question bank · {formatDate(lesson.updated_at)}
      </p>
    </div>
  );
}
