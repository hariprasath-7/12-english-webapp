import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, CheckCircle2, ClipboardCheck, Pencil, Send, XCircle } from 'lucide-react';

import { useAdminQuestions, useQuestionAction } from '../../features/admin/hooks';
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  PageHeader,
  PageLoader,
  Toast,
} from '../../components/ui';
import { DifficultyBadge, ProvenanceBadge, QuestionTypeBadge, StatusBadge } from '../../components/learning';
import { formatRelative } from '../../utils/format';
import { getErrorMessage } from '../../services/apiClient';

const TABS = [
  { value: 'pending_review', label: 'Pending review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'draft', label: 'Drafts' },
];

function QuestionPreview({ question }) {
  if (question.question_type === 'mcq') {
    return (
      <ul className="mt-3 space-y-1.5">
        {question.options.map((option) => (
          <li
            key={option.option_label}
            className={`flex items-start gap-2 rounded-xl border px-3 py-2 text-sm ${
              option.is_correct ? 'border-mint-200 bg-mint-50/70' : 'border-line bg-paper/50'
            }`}
          >
            <span
              className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px] font-extrabold ${
                option.is_correct ? 'bg-mint-600 text-white' : 'bg-paper-deep text-ink-soft'
              }`}
            >
              {option.option_label}
            </span>
            <span className="min-w-0 flex-1">
              <span className="font-semibold text-ink">{option.text_en}</span>
              <span className="mt-0.5 block text-xs text-ink-muted">
                {option.explanation_en ? (
                  option.explanation_en
                ) : (
                  <span className="text-rose-700">Missing English explanation</span>
                )}
                {option.explanation_ta ? '' : ' · '}
                {option.explanation_ta ? '' : <span className="text-rose-700">Missing Tamil explanation</span>}
              </span>
            </span>
            {option.is_correct && <Badge tone="mint">Correct</Badge>}
          </li>
        ))}
      </ul>
    );
  }
  if (question.question_type === 'fill_blank') {
    return (
      <div className="mt-3 rounded-xl border border-line bg-paper/50 p-3 text-sm">
        <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">Accepted answers</p>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {question.accepted_answers.length === 0 && (
            <span className="text-xs text-rose-700">No accepted answer yet</span>
          )}
          {question.accepted_answers.map((answer) => (
            <span
              key={answer}
              className="rounded-lg border border-mint-200 bg-mint-50 px-2 py-0.5 text-xs font-semibold text-mint-800"
            >
              {answer}
            </span>
          ))}
        </div>
      </div>
    );
  }
  return (
    <div className="mt-3 rounded-xl border border-line bg-paper/50 p-3 text-sm">
      <p className="text-xs font-bold tracking-wide text-ink-muted uppercase">Model answer</p>
      <p className="mt-1 line-clamp-3 text-sm text-ink-soft">
        {question.model_answer_en || <span className="text-rose-700">Missing model answer</span>}
      </p>
    </div>
  );
}

export default function ReviewPage() {
  const [tab, setTab] = useState('pending_review');
  const query = useAdminQuestions({ status: tab, limit: 50, page: 1 });
  const action = useQuestionAction();
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionDetails, setActionDetails] = useState([]);
  const [pending, setPending] = useState({ id: null, action: '' });
  const [rejectTarget, setRejectTarget] = useState(null);

  const items = query.data?.items || [];
  const total = query.data?.total || 0;

  const runAction = (question, actionName, successMessage) => {
    setActionError('');
    setActionDetails([]);
    setPending({ id: question.id, action: actionName });
    action.mutate(
      { id: question.id, action: actionName },
      {
        onSuccess: () => setToast({ tone: 'success', message: successMessage }),
        onError: (error) => {
          setActionError(getErrorMessage(error));
          setActionDetails(error?.errors || []);
        },
        onSettled: () => setPending({ id: null, action: '' }),
      },
    );
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Admin"
        title="Review queue"
        description="Check every extracted and AI-generated question against the textbook before approving. Approving does not publish — you publish approved questions from the Publishing page after the chapter is published."
      />

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Review status">
        {TABS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => setTab(item.value)}
            className={`rounded-xl px-4 py-2 text-sm font-bold transition ${
              tab === item.value
                ? 'bg-brand-600 text-white shadow-sm'
                : 'border border-line bg-white text-ink-soft hover:border-brand-200 hover:text-brand-700'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {actionError && (
        <Alert tone="error" title="Action failed" className="mb-4">
          <p>{actionError}</p>
          {actionDetails.length > 0 && (
            <ul className="mt-1 list-disc pl-4 text-xs">
              {actionDetails.map((detail, i) => (
                <li key={i}>{detail}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      {query.isLoading && <PageLoader label="Loading review queue…" />}
      {query.isError && <ErrorState error={query.error} onRetry={query.refetch} />}

      {!query.isLoading && !query.isError && items.length === 0 && (
        <EmptyState
          icon={ClipboardCheck}
          title={tab === 'pending_review' ? 'Nothing waiting for review' : 'No questions in this list'}
          description={
            tab === 'pending_review'
              ? 'Extracted and generated questions will appear here as soon as a processing or generation job finishes.'
              : 'Try another tab.'
          }
        />
      )}

      {items.length > 0 && (
        <div className="mb-3 text-xs font-semibold text-ink-muted">
          {total} question{total === 1 ? '' : 's'} in “{TABS.find((t) => t.value === tab)?.label}”
        </div>
      )}

      <div className="space-y-4">
        {items.map((question) => {
          const isPending = pending.id === question.id;
          const approvalErrors = question.approval_errors || [];
          return (
            <Card key={question.id} data-testid="review-card" className="p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex flex-wrap items-center gap-1.5">
                  <QuestionTypeBadge type={question.question_type} />
                  <StatusBadge status={question.status} />
                  <ProvenanceBadge provenance={question.provenance} />
                  <Badge tone="neutral">
                    {question.marks} mark{question.marks === 1 ? '' : 's'}
                  </Badge>
                  <DifficultyBadge difficulty={question.difficulty} />
                </div>
                <p className="shrink-0 text-[11px] text-ink-muted">updated {formatRelative(question.updated_at)}</p>
              </div>

              <p className="mt-3 text-xs font-semibold text-ink-muted">
                Unit {question.chapter_number}: {question.chapter_title}
                {question.source_reference
                  ? ` · source: ${question.source_reference}`
                  : question.source_page
                    ? ` · page ${question.source_page}`
                    : ''}
              </p>

              <h2 className="mt-1.5 text-base leading-snug font-bold text-ink">{question.prompt}</h2>
              {question.prompt_ta && <p className="font-tamil mt-1 text-sm text-ink-soft">{question.prompt_ta}</p>}

              {question.provenance === 'ai_generated' && (
                <p className="mt-2 flex items-start gap-1.5 rounded-xl bg-sun-50 px-3 py-2 text-xs leading-relaxed text-sun-700">
                  <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
                  AI-generated draft. Verify the facts, option explanations (English &amp; Tamil) and source page
                  against the textbook before approving. This is practice material, not an official exam question.
                </p>
              )}

              <QuestionPreview question={question} />

              {question.validation_errors.length > 0 && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5">
                  <p className="text-xs font-bold text-rose-800">
                    {approvalErrors.length > 0
                      ? `Fix ${approvalErrors.length} issue${approvalErrors.length === 1 ? '' : 's'} before approval:`
                      : 'Ready to approve. Before publishing:'}
                  </p>
                  <ul className="mt-1 list-disc space-y-0.5 pl-4 text-xs text-rose-700">
                    {(approvalErrors.length > 0 ? approvalErrors : question.validation_errors).map((issue, i) => (
                      <li key={i}>{issue}</li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-dashed border-line pt-4">
                <Link to={`/admin/questions/${question.id}`}>
                  <Button variant="secondary" size="sm">
                    <Pencil size={14} aria-hidden="true" /> Edit / open
                  </Button>
                </Link>

                {question.status === 'pending_review' && (
                  <>
                    <Button
                      data-testid="approve-question"
                      variant="success"
                      size="sm"
                      disabled={!question.can_approve || (action.isPending && !isPending)}
                      loading={isPending && pending.action === 'approve'}
                      title={!question.can_approve ? approvalErrors.join(' · ') : undefined}
                      onClick={() =>
                        runAction(question, 'approve', 'Question approved. Publish it once its chapter is published.')
                      }
                    >
                      <CheckCircle2 size={14} aria-hidden="true" /> Approve
                    </Button>
                    <Button
                      variant="dangerSoft"
                      size="sm"
                      disabled={action.isPending && !isPending}
                      onClick={() => setRejectTarget(question)}
                    >
                      <XCircle size={14} aria-hidden="true" /> Reject
                    </Button>
                  </>
                )}

                {question.status === 'approved' && (
                  <>
                    <Button
                      variant="success"
                      size="sm"
                      disabled={!question.can_publish || (action.isPending && !isPending)}
                      loading={isPending && pending.action === 'publish'}
                      title={!question.can_publish ? question.validation_errors.join(' · ') : undefined}
                      onClick={() =>
                        runAction(
                          question,
                          'publish',
                          'Question published. Students can now see it in its published chapter.',
                        )
                      }
                    >
                      <Send size={14} aria-hidden="true" /> Publish
                    </Button>
                    <Button
                      variant="dangerSoft"
                      size="sm"
                      disabled={action.isPending && !isPending}
                      onClick={() => setRejectTarget(question)}
                    >
                      <XCircle size={14} aria-hidden="true" /> Reject
                    </Button>
                  </>
                )}

                {(question.status === 'draft' || question.status === 'rejected') && (
                  <Button
                    variant="primary"
                    size="sm"
                    loading={isPending && pending.action === 'submit_review'}
                    onClick={() => runAction(question, 'submit_review', 'Question submitted for review.')}
                  >
                    <Send size={14} aria-hidden="true" /> Submit for review
                  </Button>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Reject this question?"
        message="The question will be moved to Rejected. You can still edit it and submit it for review again later."
        confirmLabel="Reject question"
        tone="danger"
        loading={action.isPending}
        onConfirm={() => {
          const target = rejectTarget;
          setRejectTarget(null);
          if (target) runAction(target, 'reject', 'Question rejected. It can be edited and resubmitted later.');
        }}
        onClose={() => setRejectTarget(null)}
      />
      <Toast message={toast?.message} tone={toast?.tone} onClose={() => setToast(null)} />
    </div>
  );
}
