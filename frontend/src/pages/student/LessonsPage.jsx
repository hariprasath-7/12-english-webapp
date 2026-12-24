import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, CheckCircle2, ClipboardList, Search } from 'lucide-react';

import { useLessons } from '../../features/lessons/hooks';
import { Button, Card, EmptyState, ErrorState, Input, PageHeader, PageLoader, ProgressBar } from '../../components/ui';
import { QUESTION_TYPE_SHORT } from '../../utils/format';

function LessonCard({ lesson }) {
  const total = lesson.question_counts.total || 0;
  const touched = lesson.progress.learned + lesson.progress.needs_practice + lesson.progress.learning;
  const pct = total ? Math.round((Math.min(touched, total) / total) * 100) : 0;
  return (
    <Card className="flex h-full flex-col p-5 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift">
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-brand-50 text-base font-extrabold text-brand-700">
          {lesson.chapter_number}
        </span>
        <div className="min-w-0 flex-1">
          <p className="truncate text-xs font-semibold text-ink-muted">{lesson.textbook_title}</p>
          <h2 className="mt-0.5 text-base leading-snug font-bold text-ink">{lesson.title}</h2>
        </div>
      </div>

      {lesson.description && (
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-ink-soft">{lesson.description}</p>
      )}

      <div className="mt-3 flex flex-wrap gap-1.5">
        <span className="inline-flex items-center gap-1 rounded-lg bg-brand-50 px-2 py-1 text-[11px] font-bold text-brand-700">
          <span className="font-extrabold">{lesson.question_counts.mcq}</span> {QUESTION_TYPE_SHORT.mcq}
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-sun-50 px-2 py-1 text-[11px] font-bold text-sun-700">
          <span className="font-extrabold">{lesson.question_counts.fill_blank}</span> {QUESTION_TYPE_SHORT.fill_blank}
        </span>
        <span className="inline-flex items-center gap-1 rounded-lg bg-mint-50 px-2 py-1 text-[11px] font-bold text-mint-800">
          <span className="font-extrabold">{lesson.question_counts.written}</span> {QUESTION_TYPE_SHORT.written}
        </span>
      </div>

      <div className="mt-4">
        <div className="mb-1.5 flex items-center justify-between text-[11px] font-semibold text-ink-muted">
          <span>
            <CheckCircle2 size={12} className="mr-1 inline text-mint-600" aria-hidden="true" />
            {lesson.progress.learned} learned
          </span>
          {lesson.progress.needs_practice > 0 ? (
            <span className="text-rose-700">{lesson.progress.needs_practice} to practise</span>
          ) : (
            <span>{total} questions</span>
          )}
        </div>
        <ProgressBar
          value={pct}
          tone={lesson.progress.needs_practice > 0 ? 'sun' : 'brand'}
          label={`Progress for ${lesson.title}`}
        />
      </div>

      <div className="mt-5 flex flex-wrap gap-2 pt-1">
        <Link to={`/lessons/${lesson.id}`} className="flex-1 sm:flex-none">
          <Button className="w-full sm:w-auto" size="sm">
            {touched > 0 ? 'Continue' : 'Start lesson'} <ArrowRight size={15} aria-hidden="true" />
          </Button>
        </Link>
        <Link to={`/lessons/${lesson.id}/study`} className="flex-1 sm:flex-none">
          <Button variant="secondary" size="sm" className="w-full sm:w-auto" disabled={total === 0}>
            <BookOpen size={15} aria-hidden="true" /> Study Mode
          </Button>
        </Link>
      </div>
    </Card>
  );
}

export default function LessonsPage() {
  const query = useLessons();
  const [search, setSearch] = useState('');

  const lessons = useMemo(() => query.data || [], [query.data]);
  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return lessons;
    return lessons.filter((l) =>
      [l.title, l.description || '', l.textbook_title].some((text) => text.toLowerCase().includes(term)),
    );
  }, [lessons, search]);

  const grouped = useMemo(() => {
    const map = new Map();
    filtered.forEach((lesson) => {
      const key = lesson.textbook_title || 'Textbook';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(lesson);
    });
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Lessons"
        title="Your English lessons"
        description="Read the chapter, then practise with Study Mode. When you feel ready, try a practice test."
      />

      {lessons.length > 0 && (
        <div className="mb-6 max-w-md">
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
              aria-hidden="true"
            />
            <Input
              type="search"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search lessons…"
              className="pl-10"
              aria-label="Search lessons"
            />
          </div>
        </div>
      )}

      {query.isLoading && <PageLoader label="Loading lessons…" />}
      {query.isError && <ErrorState error={query.error} onRetry={query.refetch} />}

      {!query.isLoading && !query.isError && lessons.length === 0 && (
        <EmptyState
          icon={BookOpen}
          title="No lessons have been published yet"
          description="Once your administrator publishes a chapter, it will show up here with study material and practice questions."
          action={
            <Button variant="secondary" onClick={() => query.refetch()}>
              Check again
            </Button>
          }
        />
      )}

      {lessons.length > 0 && filtered.length === 0 && (
        <EmptyState
          icon={Search}
          title="No lessons match your search"
          description={`Nothing found for “${search}”. Try a different word.`}
          action={
            <Button variant="secondary" size="sm" onClick={() => setSearch('')}>
              Clear search
            </Button>
          }
        />
      )}

      {grouped.map(([textbookTitle, items]) => (
        <section key={textbookTitle} className="mb-8">
          <div className="mb-3 flex items-center gap-2">
            <ClipboardList size={16} className="text-ink-muted" aria-hidden="true" />
            <h2 className="text-sm font-bold tracking-wide text-ink-soft uppercase">{textbookTitle}</h2>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {items.map((lesson) => (
              <LessonCard key={lesson.id} lesson={lesson} />
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
