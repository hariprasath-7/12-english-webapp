import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link } from 'react-router-dom';
import { BookMarked, FileText, FileUp, RefreshCw, Trash2, UploadCloud } from 'lucide-react';

import {
  useAdminTextbooks,
  useDeleteTextbook,
  useReprocessTextbook,
  useUploadTextbook,
} from '../../features/admin/hooks';
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  PageLoader,
  ProgressBar,
  Textarea,
  Toast,
} from '../../components/ui';
import { StatusBadge } from '../../components/learning';
import { formatBytes, formatDate, shortId } from '../../utils/format';
import { getErrorMessage } from '../../services/apiClient';

const MAX_PDF_MB = 100;

const uploadSchema = z.object({
  title: z.string().trim().min(2, 'Enter the textbook title').max(300, 'Title is too long'),
  edition: z.string().trim().max(120, 'Edition is too long').optional(),
  description: z.string().trim().max(2000, 'Description is too long').optional(),
  file: z
    .any()
    .refine((files) => files && files.length === 1, 'Choose a PDF file')
    .refine((files) => files?.[0]?.name?.toLowerCase().endsWith('.pdf'), 'Only .pdf files are accepted')
    .refine((files) => (files?.[0]?.size || 0) > 0, 'The chosen file is empty')
    .refine((files) => (files?.[0]?.size || 0) <= MAX_PDF_MB * 1024 * 1024, `PDF must be ${MAX_PDF_MB} MB or smaller`),
});

function UploadForm({ onUploaded }) {
  const upload = useUploadTextbook();
  const [serverError, setServerError] = useState('');
  const [details, setDetails] = useState([]);
  const [toast, setToast] = useState('');
  const [formKey, setFormKey] = useState(0);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(uploadSchema),
    defaultValues: { title: '', edition: '', description: '' },
  });

  const onSubmit = async (values) => {
    setServerError('');
    setDetails([]);
    const formData = new FormData();
    formData.append('file', values.file[0]);
    formData.append('title', values.title);
    if (values.edition) formData.append('edition', values.edition);
    if (values.description) formData.append('description', values.description);
    try {
      const result = await upload.mutateAsync(formData);
      setToast(`“${values.title}” uploaded. Processing has started.`);
      onUploaded?.(result);
      reset();
      setFormKey((key) => key + 1);
    } catch (error) {
      setServerError(getErrorMessage(error));
      setDetails(error?.errors || []);
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <div className="mb-4 flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <UploadCloud size={20} aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-extrabold text-ink">Upload a textbook PDF</h2>
          <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
            The PDF is stored privately, checked for duplicates, and processed into chapters, reading sections and draft
            questions. Nothing is shown to students until you publish it.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Textbook title" htmlFor="tb-title" error={errors.title?.message} required>
          <Input id="tb-title" placeholder="e.g. TN State Board 12th English" {...register('title')} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Edition (optional)" htmlFor="tb-edition" error={errors.edition?.message}>
            <Input id="tb-edition" placeholder="e.g. 2025 Edition" {...register('edition')} />
          </Field>
          <Field
            label="PDF file"
            htmlFor="tb-file"
            error={errors.file?.message}
            hint={`Only PDF files up to ${MAX_PDF_MB} MB.`}
            required
          >
            <input
              key={formKey}
              id="tb-file"
              type="file"
              accept="application/pdf,.pdf"
              {...register('file')}
              className="block w-full cursor-pointer rounded-xl border border-line bg-white text-sm text-ink-soft file:mr-3 file:cursor-pointer file:rounded-l-xl file:border-0 file:bg-brand-50 file:px-3.5 file:py-2.5 file:text-sm file:font-bold file:text-brand-700 hover:file:bg-brand-100"
            />
          </Field>
        </div>
        <Field label="Notes (optional)" htmlFor="tb-description" error={errors.description?.message}>
          <Textarea
            id="tb-description"
            rows={2}
            placeholder="Anything your future self should know about this upload"
            {...register('description')}
          />
        </Field>

        {serverError && (
          <Alert tone="error" title="Upload failed">
            <p>{serverError}</p>
            {details.length > 0 && (
              <ul className="mt-1 list-disc pl-4 text-xs">
                {details.map((detail, i) => (
                  <li key={i}>{detail}</li>
                ))}
              </ul>
            )}
          </Alert>
        )}

        <Button type="submit" loading={upload.isPending}>
          <FileUp size={16} aria-hidden="true" /> Upload & start processing
        </Button>
      </form>

      <Toast message={toast} tone="success" onClose={() => setToast('')} />
    </Card>
  );
}

export default function TextbooksPage() {
  const query = useAdminTextbooks();
  const deleteMutation = useDeleteTextbook();
  const reprocess = useReprocessTextbook();
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState('');
  const [toDelete, setToDelete] = useState(null);

  const textbooks = query.data || [];

  const handleReprocess = (textbook) => {
    setActionError('');
    reprocess.mutate(textbook.id, {
      onSuccess: () =>
        setToast({
          tone: 'success',
          message: `Reprocessing started for “${textbook.title}”. Existing chapters are kept.`,
        }),
      onError: (error) => setActionError(getErrorMessage(error)),
    });
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    setActionError('');
    deleteMutation.mutate(toDelete.id, {
      onSuccess: () => {
        setToast({ tone: 'success', message: `“${toDelete.title}” and its chapters were deleted.` });
        setToDelete(null);
      },
      onError: (error) => {
        setActionError(getErrorMessage(error));
        setToDelete(null);
      },
    });
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Admin"
        title="Textbooks"
        description="Upload the official 12th Standard English textbook PDF and manage processing. Use only textbook files you are permitted to store."
      />

      <UploadForm />

      {actionError && (
        <Alert tone="error" className="mt-4">
          {actionError}
        </Alert>
      )}

      <section className="mt-8">
        <h2 className="mb-3 text-base font-extrabold tracking-tight text-ink sm:text-lg">Uploaded textbooks</h2>

        {query.isLoading && <PageLoader label="Loading textbooks…" />}
        {query.isError && <ErrorState error={query.error} onRetry={query.refetch} />}
        {!query.isLoading && !query.isError && textbooks.length === 0 && (
          <EmptyState
            icon={FileText}
            title="No textbooks yet"
            description="Upload a PDF above. Once processed, chapters and draft questions will appear for review."
          />
        )}

        <div className="space-y-4">
          {textbooks.map((textbook) => {
            const job = textbook.latest_job;
            const isReprocessing = reprocess.isPending && reprocess.variables === textbook.id;
            const active = textbook.status === 'processing' || textbook.status === 'uploaded';
            return (
              <Card key={textbook.id} data-testid="textbook-card" className="p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-extrabold text-ink">{textbook.title}</h3>
                      <StatusBadge status={textbook.status} />
                      {textbook.edition && <Badge tone="neutral">{textbook.edition}</Badge>}
                    </div>
                    {textbook.description && (
                      <p className="mt-1 max-w-2xl text-sm text-ink-soft">{textbook.description}</p>
                    )}
                    <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-ink-muted">
                      <span className="inline-flex items-center gap-1">
                        <FileText size={12} aria-hidden="true" /> {textbook.original_filename} ·{' '}
                        {formatBytes(textbook.file_size_bytes)}
                      </span>
                      <span>{textbook.page_count ? `${textbook.page_count} pages` : 'Page count pending'}</span>
                      <span>Checksum {shortId(textbook.checksum)}</span>
                      <span>Uploaded {formatDate(textbook.created_at)}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
                      <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-brand-700">
                        {textbook.chapter_count} chapter{textbook.chapter_count === 1 ? '' : 's'}
                      </span>
                      <span className="rounded-lg bg-sun-50 px-2.5 py-1 text-sun-700">
                        {textbook.question_count} question{textbook.question_count === 1 ? '' : 's'}
                      </span>
                      <span className="rounded-lg bg-mint-50 px-2.5 py-1 text-mint-800">
                        {textbook.published_question_count} published
                      </span>
                    </div>

                    {job &&
                      (active || job.status === 'failed' || job.status === 'queued' || job.status === 'running') && (
                        <div className="mt-4 max-w-md">
                          <div className="mb-1 flex items-center justify-between text-[11px] font-semibold text-ink-soft">
                            <span>
                              Processing job · attempt {job.attempts}/{job.max_attempts}
                            </span>
                            <span>{job.progress}%</span>
                          </div>
                          <ProgressBar
                            value={job.progress}
                            tone={job.status === 'failed' ? 'rose' : 'brand'}
                            label="Textbook processing progress"
                          />
                        </div>
                      )}
                    {job?.status === 'failed' && (
                      <Alert tone="error" className="mt-3" title="Processing failed">
                        {job.error_message || 'The job failed. Try reprocessing or check the processing jobs page.'}
                      </Alert>
                    )}
                  </div>

                  <div className="flex shrink-0 flex-wrap items-center gap-2 lg:flex-col lg:items-stretch">
                    <Link to={`/admin/chapters?textbook_id=${textbook.id}`}>
                      <Button variant="primary" size="sm" className="w-full">
                        <BookMarked size={14} aria-hidden="true" /> View chapters
                      </Button>
                    </Link>
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => handleReprocess(textbook)}
                      loading={isReprocessing}
                      disabled={active}
                    >
                      <RefreshCw size={14} aria-hidden="true" /> Reprocess
                    </Button>
                    <Button variant="dangerSoft" size="sm" onClick={() => setToDelete(textbook)}>
                      <Trash2 size={14} aria-hidden="true" /> Delete
                    </Button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this textbook?"
        message={
          toDelete
            ? `“${toDelete.title}” will be permanently removed along with its chapters, reading sections, questions and stored PDF. Student progress for its questions will also be removed. This cannot be undone.`
            : ''
        }
        confirmLabel="Delete textbook"
        loading={deleteMutation.isPending}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
      <Toast message={toast?.message} tone={toast?.tone} onClose={() => setToast(null)} />
    </div>
  );
}
