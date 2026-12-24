import { Link, useSearchParams } from 'react-router-dom';
import { ClipboardCheck, Pencil, Plus, Search, X } from 'lucide-react';

import { useAdminChapters, useAdminQuestions } from '../../features/admin/hooks';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  PageLoader,
  Select,
} from '../../components/ui';
import { ProvenanceBadge, QuestionTypeBadge, StatusBadge } from '../../components/learning';
import { formatRelative, shortId } from '../../utils/format';

const STATUS_OPTIONS = [
  { value: '', label: 'All statuses' },
  { value: 'draft', label: 'Draft' },
  { value: 'pending_review', label: 'Pending review' },
  { value: 'approved', label: 'Approved' },
  { value: 'published', label: 'Published' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'archived', label: 'Archived' },
];

const TYPE_OPTIONS = [
  { value: '', label: 'All types' },
  { value: 'mcq', label: 'MCQ' },
  { value: 'fill_blank', label: 'Fill in the blanks' },
  { value: 'written', label: 'Written' },
];

const LIMIT = 10;

export default function QuestionsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const chapterId = searchParams.get('chapter_id') || '';
  const status = searchParams.get('status') || '';
  const questionType = searchParams.get('question_type') || '';
  const search = searchParams.get('search') || '';
  const page = Math.max(1, Number(searchParams.get('page') || 1));

  const params = {
    chapter_id: chapterId || undefined,
    status: status || undefined,
    question_type: questionType || undefined,
    search: search || undefined,
    page,
    limit: LIMIT,
  };
  const query = useAdminQuestions(params);
  const chaptersQuery = useAdminChapters();
  const chapters = chaptersQuery.data || [];

  const updateParams = (patch) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(patch).forEach(([key, value]) => {
      if (value === '' || value === undefined || value === null) next.delete(key);
      else next.set(key, String(value));
    });
    if (!('page' in patch)) next.delete('page');
    setSearchParams(next, { replace: true });
  };

  const data = query.data;
  const items = data?.items || [];
  const total = data?.total || 0;
  const totalPages = Math.max(1, Math.ceil(total / LIMIT));
  const counts = data?.status_counts || {};
  const activeFilters = Boolean(chapterId || status || questionType || search);

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Admin"
        title="Question bank"
        description="Search, filter and edit every question across all textbooks — MCQs, fill-in-the-blanks and written questions."
        actions={
          <Link to="/admin/questions/new">
            <Button>
              <Plus size={16} aria-hidden="true" /> New question
            </Button>
          </Link>
        }
      />

      <Card className="mb-5 p-4">
        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-[1fr_160px_170px_1fr]">
          <div>
            <label htmlFor="q-chapter" className="mb-1 block text-xs font-bold text-ink-soft">
              Chapter
            </label>
            <Select
              id="q-chapter"
              value={chapterId}
              onChange={(event) => updateParams({ chapter_id: event.target.value })}
            >
              <option value="">All chapters</option>
              {chapters.map((chapter) => (
                <option key={chapter.id} value={chapter.id}>
                  Unit {chapter.chapter_number}: {chapter.title}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="q-type" className="mb-1 block text-xs font-bold text-ink-soft">
              Type
            </label>
            <Select
              id="q-type"
              value={questionType}
              onChange={(event) => updateParams({ question_type: event.target.value })}
            >
              {TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <div>
            <label htmlFor="q-status" className="mb-1 block text-xs font-bold text-ink-soft">
              Status
            </label>
            <Select id="q-status" value={status} onChange={(event) => updateParams({ status: event.target.value })}>
              {STATUS_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              const data = new FormData(event.currentTarget);
              updateParams({ search: String(data.get('search') || '').trim() });
            }}
          >
            <label htmlFor="q-search" className="mb-1 block text-xs font-bold text-ink-soft">
              Search question text
            </label>
            <div className="flex gap-2">
              <Input
                id="q-search"
                name="search"
                type="search"
                key={search}
                defaultValue={search}
                placeholder="Search…"
              />
              <Button type="submit" variant="secondary" size="md" aria-label="Search">
                <Search size={16} />
              </Button>
            </div>
          </form>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-dashed border-line pt-3 text-xs">
          <span className="font-bold text-ink-soft">Status counts:</span>
          {Object.keys(counts).length === 0 && <span className="text-ink-muted">No questions yet</span>}
          {Object.entries(counts).map(([key, count]) => (
            <button
              key={key}
              type="button"
              onClick={() => updateParams({ status: key })}
              className="rounded-lg transition hover:opacity-80"
              aria-label={`Filter by ${key} (${count})`}
            >
              <StatusBadge status={key} /> <span className="ml-0.5 font-bold text-ink-soft">{count}</span>
            </button>
          ))}
          {activeFilters && (
            <button
              type="button"
              onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}
              className="ml-auto inline-flex items-center gap-1 rounded-lg px-2 py-1 font-bold text-brand-700 hover:bg-brand-50"
            >
              <X size={13} aria-hidden="true" /> Clear filters
            </button>
          )}
        </div>
      </Card>

      {query.isLoading && <PageLoader label="Loading questions…" />}
      {query.isError && <ErrorState error={query.error} onRetry={query.refetch} />}

      {!query.isLoading && !query.isError && items.length === 0 && (
        <EmptyState
          icon={ClipboardCheck}
          title={activeFilters ? 'No questions match these filters' : 'No questions yet'}
          description={
            activeFilters
              ? 'Try a different chapter, status or search term.'
              : 'Upload a textbook, generate drafts from a chapter, or create a question manually.'
          }
          action={
            activeFilters ? (
              <Button variant="secondary" onClick={() => setSearchParams(new URLSearchParams(), { replace: true })}>
                Clear filters
              </Button>
            ) : (
              <Link to="/admin/questions/new">
                <Button>
                  <Plus size={15} aria-hidden="true" /> Create question
                </Button>
              </Link>
            )
          }
        />
      )}

      {items.length > 0 && (
        <>
          <div className="mb-3 text-xs font-semibold text-ink-muted">
            Showing {(page - 1) * LIMIT + 1}–{Math.min(page * LIMIT, total)} of {total} question{total === 1 ? '' : 's'}
          </div>
          <div className="space-y-3">
            {items.map((question) => {
              const visibleErrors = question.approval_errors || [];
              const publishOnly = question.validation_errors.filter((e) => !visibleErrors.includes(e));
              return (
                <Card key={question.id} className="p-4 sm:p-5">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <QuestionTypeBadge type={question.question_type} />
                        <StatusBadge status={question.status} />
                        <ProvenanceBadge provenance={question.provenance} />
                        <Badge tone="neutral">
                          {question.marks} mark{question.marks === 1 ? '' : 's'}
                        </Badge>
                        <span className="text-[11px] text-ink-muted">#{shortId(question.id)}</span>
                      </div>
                      <p className="mt-2 line-clamp-2 text-sm font-bold text-ink">{question.prompt}</p>
                      <p className="mt-1 text-xs text-ink-muted">
                        Unit {question.chapter_number}: {question.chapter_title} · updated{' '}
                        {formatRelative(question.updated_at)}
                        {question.source_reference ? ` · source: ${question.source_reference}` : ''}
                      </p>
                      {visibleErrors.length > 0 && (
                        <Alert tone="warning" className="mt-2.5 py-2 text-xs">
                          <span className="font-bold">
                            {visibleErrors.length} issue{visibleErrors.length === 1 ? '' : 's'} to fix before
                            approval:{' '}
                          </span>
                          {visibleErrors.slice(0, 2).join('; ')}
                          {visibleErrors.length > 2 ? ` (+${visibleErrors.length - 2} more)` : ''}
                        </Alert>
                      )}
                      {visibleErrors.length === 0 && publishOnly.length > 0 && question.status !== 'published' && (
                        <p className="mt-2 text-[11px] font-medium text-sun-700">{publishOnly[0]}</p>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <Link to={`/admin/questions/${question.id}`}>
                        <Button variant="secondary" size="sm">
                          <Pencil size={14} aria-hidden="true" /> Edit / review
                        </Button>
                      </Link>
                      {question.status === 'pending_review' && (
                        <Link to="/admin/review">
                          <Button variant="ghost" size="sm">
                            Review queue
                          </Button>
                        </Link>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>

          {totalPages > 1 && (
            <div className="mt-5 flex items-center justify-between gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={page <= 1}
                onClick={() => updateParams({ page: page - 1 })}
              >
                Previous
              </Button>
              <span className="text-xs font-semibold text-ink-muted">
                Page {page} of {totalPages}
              </span>
              <Button
                variant="secondary"
                size="sm"
                disabled={page >= totalPages}
                onClick={() => updateParams({ page: page + 1 })}
              >
                Next
              </Button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
