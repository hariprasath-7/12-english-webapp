import { useState } from 'react';
import { CheckCircle2, RotateCcw } from 'lucide-react';

import { useRetryJob, useAdminJobs } from '../../features/admin/hooks';
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  PageHeader,
  PageLoader,
  ProgressBar,
  Select,
  Toast,
} from '../../components/ui';
import { StatusBadge } from '../../components/learning';
import { formatDate, formatRelative, shortId } from '../../utils/format';
import { getErrorMessage } from '../../services/apiClient';

const JOB_LABELS = { process_textbook: 'Textbook processing', generate_questions: 'Question generation' };

export default function JobsPage() {
  const [statusFilter, setStatusFilter] = useState('');
  const params = statusFilter ? { status: statusFilter } : {};
  const query = useAdminJobs(params);
  const retry = useRetryJob();
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState('');

  const jobs = query.data || [];

  const handleRetry = (job) => {
    setActionError('');
    retry.mutate(job.id, {
      onSuccess: () => setToast({ tone: 'success', message: 'Retry started. The job will run again shortly.' }),
      onError: (err) => setActionError(getErrorMessage(err)),
    });
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Admin"
        title="Processing jobs"
        description="PDF processing and AI question generation run as persistent jobs with retries. Queued jobs can also be processed by a separate worker deployment."
        actions={
          <div className="w-44">
            <Select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter jobs by status"
            >
              <option value="">All statuses</option>
              <option value="queued">Queued</option>
              <option value="running">Running</option>
              <option value="completed">Completed</option>
              <option value="failed">Failed</option>
            </Select>
          </div>
        }
      />

      {actionError && (
        <Alert tone="error" className="mb-4">
          {actionError}
        </Alert>
      )}

      {query.isLoading && <PageLoader label="Loading jobs…" />}
      {query.isError && <ErrorState error={query.error} onRetry={query.refetch} />}
      {!query.isLoading && !query.isError && jobs.length === 0 && (
        <EmptyState
          title="No jobs found"
          description={
            statusFilter
              ? `There are no ${statusFilter} jobs right now.`
              : 'Upload a textbook or generate questions to create a job.'
          }
        />
      )}

      {jobs.length > 0 && (
        <div className="space-y-3">
          {jobs.map((job) => (
            <Card key={job.id} className="p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-sm font-extrabold text-ink">{JOB_LABELS[job.job_type] || job.job_type}</h2>
                    <StatusBadge status={job.status} />
                    <Badge tone="neutral">
                      Attempt {job.attempts}/{job.max_attempts}
                    </Badge>
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    Job {shortId(job.id)} · created {formatDate(job.created_at, { withTime: true })}
                    {job.completed_at ? ` · finished ${formatRelative(job.completed_at)}` : ''}
                  </p>
                </div>
                {job.status === 'failed' && (
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => handleRetry(job)}
                    loading={retry.isPending && retry.variables === job.id}
                  >
                    <RotateCcw size={14} aria-hidden="true" /> Retry job
                  </Button>
                )}
              </div>

              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-xs font-semibold text-ink-soft">
                  <span>
                    {job.processed_items}/{job.total_items || '—'} items processed
                  </span>
                  <span>{job.progress}%</span>
                </div>
                <ProgressBar
                  value={job.progress}
                  tone={job.status === 'failed' ? 'rose' : job.status === 'completed' ? 'mint' : 'brand'}
                  label={`Job ${shortId(job.id)} progress`}
                />
              </div>

              {job.error_message && (
                <Alert tone="error" className="mt-3" title="Error details">
                  <span className="break-words">{job.error_message}</span>
                </Alert>
              )}

              {job.status === 'completed' && job.result_summary && (
                <div className="mt-3 rounded-xl bg-mint-50 px-4 py-3 text-xs leading-relaxed text-mint-800">
                  {job.job_type === 'process_textbook' ? (
                    <p>
                      <CheckCircle2 size={13} className="mr-1 inline" aria-hidden="true" />
                      Extracted {job.result_summary.chapters_created} chapter(s), {job.result_summary.sections_created}{' '}
                      reading section(s) and {job.result_summary.questions_extracted} existing question draft(s) from{' '}
                      {job.result_summary.page_count} page(s).
                      {job.result_summary.chapters_skipped > 0 &&
                        ` Skipped ${job.result_summary.chapters_skipped} already-processed chapter(s).`}
                    </p>
                  ) : (
                    <p>
                      <CheckCircle2 size={13} className="mr-1 inline" aria-hidden="true" />
                      Provider: {job.result_summary.provider}. Created {job.result_summary.created} draft question(s),
                      skipped {job.result_summary.skipped_duplicates} duplicate(s), rejected{' '}
                      {job.result_summary.invalid_items} invalid item(s). Drafts are waiting for review.
                    </p>
                  )}
                  {job.result_summary.errors?.length > 0 && (
                    <ul className="mt-2 list-disc space-y-0.5 pl-4 text-rose-700">
                      {job.result_summary.errors.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  )}
                  {job.result_summary.note && <p className="mt-1.5 font-semibold">{job.result_summary.note}</p>}
                </div>
              )}
            </Card>
          ))}
        </div>
      )}

      <Toast message={toast?.message} tone={toast?.tone} onClose={() => setToast(null)} />
    </div>
  );
}
