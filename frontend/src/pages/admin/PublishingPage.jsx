import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, BookMarked, CheckCircle2, Eye, EyeOff, Send, ShieldCheck } from 'lucide-react';

import { useAdminChapters, useAdminQuestions, useQuestionAction, useUpdateChapter } from '../../features/admin/hooks';
import { Alert, Badge, Button, Card, EmptyState, ErrorState, PageHeader, PageLoader, Toast } from '../../components/ui';
import { ProvenanceBadge, QuestionTypeBadge, StatusBadge } from '../../components/learning';
import { getErrorMessage } from '../../services/apiClient';

export default function PublishingPage() {
  const chaptersQuery = useAdminChapters();
  const approvedQuery = useAdminQuestions({ status: 'approved', limit: 100, page: 1 });
  const publishedQuery = useAdminQuestions({ status: 'published', limit: 100, page: 1 });
  const updateChapter = useUpdateChapter();
  const questionAction = useQuestionAction();

  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionDetails, setActionDetails] = useState([]);
  const [pendingChapter, setPendingChapter] = useState(null);
  const [pendingQuestion, setPendingQuestion] = useState(null);

  const chapters = chaptersQuery.data || [];
  const approved = approvedQuery.data?.items || [];
  const approvedTotal = approvedQuery.data?.total || 0;
  const published = publishedQuery.data?.items || [];
  const publishedTotal = publishedQuery.data?.total || 0;

  const showError = (error) => {
    setActionError(getErrorMessage(error));
    setActionDetails(error?.errors || []);
  };

  const toggleChapter = (chapter) => {
    setActionError('');
    setActionDetails([]);
    setPendingChapter(chapter.id);
    const nextStatus = chapter.status === 'published' ? 'draft' : 'published';
    updateChapter.mutate(
      { id: chapter.id, payload: { status: nextStatus } },
      {
        onSuccess: () =>
          setToast({
            tone: 'success',
            message:
              nextStatus === 'published'
                ? 'Chapter published. Now publish its approved questions.'
                : 'Chapter unpublished. Students can no longer see it.',
          }),
        onError: showError,
        onSettled: () => setPendingChapter(null),
      },
    );
  };

  const questionStatusAction = (question, actionName, successMessage) => {
    setActionError('');
    setActionDetails([]);
    setPendingQuestion(`${question.id}:${actionName}`);
    questionAction.mutate(
      { id: question.id, action: actionName },
      {
        onSuccess: () => setToast({ tone: 'success', message: successMessage }),
        onError: showError,
        onSettled: () => setPendingQuestion(null),
      },
    );
  };

  const loading = chaptersQuery.isLoading || approvedQuery.isLoading;
  const hasError = chaptersQuery.isError || approvedQuery.isError;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Admin"
        title="Publishing"
        description="Publish chapters and approved questions. Students only ever see published chapters with published questions — nothing from AI or PDF extraction is published automatically."
      />

      <Alert tone="info" title="Publishing order" className="mb-5">
        <ol className="list-decimal space-y-0.5 pl-4 text-xs">
          <li>Publish the chapter (it needs at least one reading section).</li>
          <li>
            Publish its approved questions. MCQs need English &amp; Tamil explanations for all four options; written
            questions need model answers, keywords and expected points.
          </li>
          <li>
            Unpublish a chapter any time to hide the whole lesson from students. Submitted tests keep their own
            snapshots.
          </li>
        </ol>
      </Alert>

      {actionError && (
        <Alert tone="error" title="Publishing action failed" className="mb-4">
          <p>{actionError}</p>
          {actionDetails.length > 0 && (
            <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs">
              {actionDetails.map((detail, i) => (
                <li key={i}>{detail}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      {loading && <PageLoader label="Loading publishing overview…" />}
      {hasError && (
        <ErrorState
          error={chaptersQuery.error || approvedQuery.error}
          onRetry={() => {
            chaptersQuery.refetch();
            approvedQuery.refetch();
          }}
        />
      )}

      {!loading && !hasError && (
        <div className="space-y-8">
          {/* Chapters */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <BookMarked size={18} className="text-brand-600" aria-hidden="true" />
              <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">1. Chapters</h2>
              <Badge tone="neutral">{chapters.length} total</Badge>
            </div>
            {chapters.length === 0 ? (
              <EmptyState
                icon={BookMarked}
                title="No chapters yet"
                description="Upload and process a textbook first, or create a chapter manually."
                action={
                  <Link to="/admin/textbooks">
                    <Button>
                      Go to textbooks <ArrowRight size={15} aria-hidden="true" />
                    </Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {chapters.map((chapter) => {
                  const isPublished = chapter.status === 'published';
                  const blocked = !isPublished && chapter.publish_errors.length > 0;
                  const busy = pendingChapter === chapter.id;
                  return (
                    <Card key={chapter.id} data-testid="publish-chapter-card" className="p-4 sm:p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-brand-50 text-xs font-extrabold text-brand-700">
                              {chapter.chapter_number}
                            </span>
                            <h3 className="text-sm font-extrabold text-ink">{chapter.title}</h3>
                            <StatusBadge status={chapter.status} />
                          </div>
                          <p className="mt-1 text-xs text-ink-muted">
                            {chapter.textbook_title} · {chapter.content_count} reading section
                            {chapter.content_count === 1 ? '' : 's'} · {chapter.question_counts.total} question
                            {chapter.question_counts.total === 1 ? '' : 's'} in its bank
                          </p>
                          {blocked && (
                            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-sun-700">
                              {chapter.publish_errors.map((issue, i) => (
                                <li key={i}>{issue}</li>
                              ))}
                            </ul>
                          )}
                          {isPublished && (
                            <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-mint-700">
                              <CheckCircle2 size={13} aria-hidden="true" /> Visible to students on the lessons page
                            </p>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Link to={`/admin/chapters/${chapter.id}`}>
                            <Button variant="ghost" size="sm">
                              Open
                            </Button>
                          </Link>
                          <Link to={`/admin/questions?chapter_id=${chapter.id}`}>
                            <Button variant="secondary" size="sm">
                              Questions
                            </Button>
                          </Link>
                          <Button
                            data-testid="publish-chapter-button"
                            variant={isPublished ? 'secondary' : 'success'}
                            size="sm"
                            loading={busy}
                            disabled={blocked || (updateChapter.isPending && !busy)}
                            title={blocked ? chapter.publish_errors.join(' · ') : undefined}
                            onClick={() => toggleChapter(chapter)}
                          >
                            {isPublished ? (
                              <>
                                <EyeOff size={14} aria-hidden="true" /> Unpublish
                              </>
                            ) : (
                              <>
                                <Eye size={14} aria-hidden="true" /> Publish chapter
                              </>
                            )}
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Approved questions */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <ShieldCheck size={18} className="text-mint-600" aria-hidden="true" />
              <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">
                2. Approved questions ready to publish
              </h2>
              <Badge tone="sun">{approvedTotal}</Badge>
            </div>
            {approved.length === 0 ? (
              <EmptyState
                icon={CheckCircle2}
                title="No approved questions waiting"
                description="Questions appear here after they pass validation and are approved from the Review queue or question editor."
                action={
                  <Link to="/admin/review">
                    <Button variant="secondary">Open review queue</Button>
                  </Link>
                }
              />
            ) : (
              <div className="space-y-3">
                {approved.map((question) => {
                  const errors = question.validation_errors || [];
                  const blocked = errors.length > 0 || !question.can_publish;
                  const busy = pendingQuestion === `${question.id}:publish`;
                  return (
                    <Card key={question.id} data-testid="approved-question-card" className="p-4 sm:p-5">
                      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <QuestionTypeBadge type={question.question_type} />
                            <ProvenanceBadge provenance={question.provenance} />
                            <Badge tone="neutral">
                              {question.marks} mark{question.marks === 1 ? '' : 's'}
                            </Badge>
                          </div>
                          <p className="mt-2 line-clamp-2 text-sm font-bold text-ink">{question.prompt}</p>
                          <p className="mt-1 text-xs text-ink-muted">
                            Unit {question.chapter_number}: {question.chapter_title}
                          </p>
                          {blocked && (
                            <ul className="mt-2 list-disc space-y-0.5 pl-4 text-xs text-rose-700">
                              {(errors.length > 0 ? errors : ['This question is not ready to publish.']).map(
                                (issue, i) => (
                                  <li key={i}>{issue}</li>
                                ),
                              )}
                            </ul>
                          )}
                        </div>
                        <div className="flex shrink-0 flex-wrap items-center gap-2">
                          <Link to={`/admin/questions/${question.id}`}>
                            <Button variant="ghost" size="sm">
                              Edit
                            </Button>
                          </Link>
                          <Button
                            data-testid="publish-question-button"
                            variant="success"
                            size="sm"
                            loading={busy}
                            disabled={blocked || (questionAction.isPending && !busy)}
                            title={blocked ? errors.join(' · ') : undefined}
                            onClick={() =>
                              questionStatusAction(question, 'publish', 'Question published. Students can see it now.')
                            }
                          >
                            <Send size={14} aria-hidden="true" /> Publish question
                          </Button>
                        </div>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>

          {/* Published questions */}
          <section>
            <div className="mb-3 flex items-center gap-2">
              <Eye size={18} className="text-brand-600" aria-hidden="true" />
              <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">3. Published questions</h2>
              <Badge tone="mint">{publishedTotal}</Badge>
            </div>
            {published.length === 0 ? (
              <Card className="p-6 text-center text-sm text-ink-muted">No questions are published yet.</Card>
            ) : (
              <div className="space-y-2.5">
                {published.map((question) => {
                  const busy = pendingQuestion === `${question.id}:unpublish`;
                  return (
                    <Card
                      key={question.id}
                      data-testid="published-question-card"
                      className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <QuestionTypeBadge type={question.question_type} />
                          <ProvenanceBadge provenance={question.provenance} />
                        </div>
                        <p className="mt-1.5 line-clamp-1 text-sm font-semibold text-ink">{question.prompt}</p>
                        <p className="mt-0.5 text-xs text-ink-muted">
                          Unit {question.chapter_number}: {question.chapter_title}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        <Link to={`/admin/questions/${question.id}`}>
                          <Button variant="ghost" size="sm">
                            Edit
                          </Button>
                        </Link>
                        <Button
                          variant="secondary"
                          size="sm"
                          loading={busy}
                          disabled={questionAction.isPending && !busy}
                          onClick={() =>
                            questionStatusAction(question, 'unpublish', 'Question unpublished. It is back in Approved.')
                          }
                        >
                          <EyeOff size={14} aria-hidden="true" /> Unpublish
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      )}

      <Toast message={toast?.message} tone={toast?.tone} onClose={() => setToast(null)} />
    </div>
  );
}
