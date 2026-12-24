import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BookOpen, Eye, EyeOff, FileText, ListChecks, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';

import {
  useAdminChapter,
  useCreateContent,
  useDeleteChapter,
  useDeleteContent,
  useGenerateQuestions,
  useUpdateChapter,
  useUpdateContent,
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
  Modal,
  PageHeader,
  PageLoader,
  Select,
  Textarea,
  Toast,
} from '../../components/ui';
import { StatusBadge } from '../../components/learning';
import { getErrorMessage } from '../../services/apiClient';

const detailsSchema = z
  .object({
    chapter_number: z.coerce.number().int('Use a whole number').min(0, 'Cannot be negative').max(200, 'Too large'),
    title: z.string().trim().min(2, 'Enter a chapter title').max(300, 'Title is too long'),
    description: z.string().trim().max(2000).optional(),
    start_page: z.union([z.literal(''), z.coerce.number().int().min(1)]).optional(),
    end_page: z.union([z.literal(''), z.coerce.number().int().min(1)]).optional(),
  })
  .refine((data) => !data.start_page || !data.end_page || Number(data.start_page) <= Number(data.end_page), {
    message: 'End page must be greater than or equal to start page',
    path: ['end_page'],
  });

function ChapterDetailsForm({ chapter, onSaved }) {
  const updateChapter = useUpdateChapter();
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(detailsSchema),
    defaultValues: {
      chapter_number: chapter.chapter_number,
      title: chapter.title,
      description: chapter.description || '',
      start_page: chapter.start_page ?? '',
      end_page: chapter.end_page ?? '',
    },
  });

  const onSubmit = async (values) => {
    setMessage('');
    setError('');
    const payload = {
      chapter_number: Number(values.chapter_number),
      title: values.title.trim(),
      description: values.description?.trim() || null,
      start_page: values.start_page === '' || values.start_page === undefined ? null : Number(values.start_page),
      end_page: values.end_page === '' || values.end_page === undefined ? null : Number(values.end_page),
    };
    try {
      await updateChapter.mutateAsync({ id: chapter.id, payload });
      setMessage('Chapter details saved.');
      onSaved?.();
    } catch (err) {
      setError(getErrorMessage(err));
    }
  };

  return (
    <Card className="p-5 sm:p-6">
      <h2 className="text-base font-extrabold text-ink">Chapter details</h2>
      <form onSubmit={handleSubmit(onSubmit)} className="mt-4 space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[110px_1fr]">
          <Field label="Number" htmlFor="edit-chapter-number" error={errors.chapter_number?.message}>
            <Input id="edit-chapter-number" type="number" min={0} {...register('chapter_number')} />
          </Field>
          <Field label="Title" htmlFor="edit-chapter-title" error={errors.title?.message} required>
            <Input id="edit-chapter-title" {...register('title')} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start page" htmlFor="edit-chapter-start" error={errors.start_page?.message}>
            <Input id="edit-chapter-start" type="number" min={1} {...register('start_page')} />
          </Field>
          <Field label="End page" htmlFor="edit-chapter-end" error={errors.end_page?.message}>
            <Input id="edit-chapter-end" type="number" min={1} {...register('end_page')} />
          </Field>
        </div>
        <Field label="Description" htmlFor="edit-chapter-description" error={errors.description?.message}>
          <Textarea id="edit-chapter-description" rows={2} {...register('description')} />
        </Field>
        {error && <Alert tone="error">{error}</Alert>}
        {message && <Alert tone="success">{message}</Alert>}
        <Button type="submit" loading={updateChapter.isPending} disabled={!isDirty}>
          Save details
        </Button>
      </form>
    </Card>
  );
}

const contentSchema = z
  .object({
    content_type: z.enum(['section', 'summary', 'notes', 'intro']),
    title: z.string().trim().max(300).optional(),
    content_en: z.string().trim().min(1, 'English content is required'),
    content_ta: z.string().optional(),
    source_page_start: z.union([z.literal(''), z.coerce.number().int().min(1)]).optional(),
    source_page_end: z.union([z.literal(''), z.coerce.number().int().min(1)]).optional(),
    order_index: z.coerce.number().int().min(0),
  })
  .refine(
    (data) =>
      !data.source_page_start ||
      !data.source_page_end ||
      Number(data.source_page_start) <= Number(data.source_page_end),
    { message: 'End page must be greater than or equal to start page', path: ['source_page_end'] },
  );

function ContentModal({ open, onClose, chapterId, content, defaultOrder, onSaved }) {
  const createContent = useCreateContent(chapterId);
  const updateContent = useUpdateContent();
  const editing = Boolean(content);
  const [serverError, setServerError] = useState('');
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(contentSchema),
    defaultValues: editing
      ? {
          content_type: content.content_type,
          title: content.title || '',
          content_en: content.content_en,
          content_ta: content.content_ta || '',
          source_page_start: content.source_page_start ?? '',
          source_page_end: content.source_page_end ?? '',
          order_index: content.order_index,
        }
      : {
          content_type: 'section',
          title: '',
          content_en: '',
          content_ta: '',
          source_page_start: '',
          source_page_end: '',
          order_index: defaultOrder,
        },
  });

  const submitting = createContent.isPending || updateContent.isPending;

  const onSubmit = async (values) => {
    setServerError('');
    const payload = {
      content_type: values.content_type,
      title: values.title?.trim() || null,
      content_en: values.content_en.trim(),
      content_ta: values.content_ta?.trim() || null,
      source_page_start:
        values.source_page_start === '' || values.source_page_start === undefined
          ? null
          : Number(values.source_page_start),
      source_page_end:
        values.source_page_end === '' || values.source_page_end === undefined ? null : Number(values.source_page_end),
      order_index: Number(values.order_index),
    };
    try {
      if (editing) {
        await updateContent.mutateAsync({ id: content.id, payload });
      } else {
        await createContent.mutateAsync(payload);
      }
      onSaved?.();
    } catch (err) {
      setServerError(getErrorMessage(err));
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? undefined : onClose}
      title={editing ? 'Edit reading section' : 'Add reading section'}
      description="Write the reading material students will see. Tamil translation is optional."
      size="lg"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" form="content-form" loading={submitting}>
            {editing ? 'Save section' : 'Add section'}
          </Button>
        </>
      }
    >
      <form id="content-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <div className="grid gap-4 sm:grid-cols-[1fr_140px]">
          <Field label="Section title (optional)" htmlFor="content-title" error={errors.title?.message}>
            <Input id="content-title" placeholder="e.g. About the author" {...register('title')} />
          </Field>
          <Field label="Order" htmlFor="content-order" error={errors.order_index?.message}>
            <Input id="content-order" type="number" min={0} {...register('order_index')} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
          <Field label="Type" htmlFor="content-type" error={errors.content_type?.message}>
            <Select id="content-type" {...register('content_type')}>
              <option value="section">Reading section</option>
              <option value="summary">Summary</option>
              <option value="notes">Notes</option>
              <option value="intro">Introduction</option>
            </Select>
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Start page" htmlFor="content-start" error={errors.source_page_start?.message}>
              <Input id="content-start" type="number" min={1} {...register('source_page_start')} />
            </Field>
            <Field label="End page" htmlFor="content-end" error={errors.source_page_end?.message}>
              <Input id="content-end" type="number" min={1} {...register('source_page_end')} />
            </Field>
          </div>
        </div>
        <Field
          label="Content (English or source language)"
          htmlFor="content-en"
          error={errors.content_en?.message}
          required
        >
          <Textarea id="content-en" rows={8} {...register('content_en')} />
        </Field>
        <Field
          label="Tamil explanation / translation (optional)"
          htmlFor="content-ta"
          error={errors.content_ta?.message}
        >
          <Textarea id="content-ta" rows={4} className="font-tamil" {...register('content_ta')} />
        </Field>
        {serverError && <Alert tone="error">{serverError}</Alert>}
      </form>
    </Modal>
  );
}

function GenerateQuestionsCard({ chapterId }) {
  const generate = useGenerateQuestions();
  const [mcqCount, setMcqCount] = useState(4);
  const [fillCount, setFillCount] = useState(2);
  const [writtenCount, setWrittenCount] = useState(2);
  const [instructions, setInstructions] = useState('');
  const [error, setError] = useState('');
  const [job, setJob] = useState(null);

  const total = Number(mcqCount) + Number(fillCount) + Number(writtenCount);

  const submit = () => {
    setError('');
    setJob(null);
    generate.mutate(
      {
        chapterId,
        payload: {
          mcq_count: Number(mcqCount) || 0,
          fill_blank_count: Number(fillCount) || 0,
          written_count: Number(writtenCount) || 0,
          instructions: instructions.trim() || null,
        },
      },
      {
        onSuccess: (data) => setJob(data),
        onError: (err) => setError([getErrorMessage(err), ...(err?.errors || [])].join(' ')),
      },
    );
  };

  return (
    <Card className="p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sun-50 text-sun-600">
          <Sparkles size={20} aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-base font-extrabold text-ink">Generate question drafts with AI</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-soft">
            Drafts are created as <strong>pending review</strong> and are never published automatically. Every draft is
            checked for the required structure, valid source page and duplicates before it is saved.
          </p>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-3 gap-3">
        <div>
          <label htmlFor="gen-mcq" className="mb-1 block text-xs font-bold text-ink-soft">
            MCQ
          </label>
          <Input
            id="gen-mcq"
            type="number"
            min={0}
            max={30}
            value={mcqCount}
            onChange={(event) => setMcqCount(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="gen-fill" className="mb-1 block text-xs font-bold text-ink-soft">
            Fill blanks
          </label>
          <Input
            id="gen-fill"
            type="number"
            min={0}
            max={30}
            value={fillCount}
            onChange={(event) => setFillCount(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="gen-written" className="mb-1 block text-xs font-bold text-ink-soft">
            Written
          </label>
          <Input
            id="gen-written"
            type="number"
            min={0}
            max={20}
            value={writtenCount}
            onChange={(event) => setWrittenCount(event.target.value)}
          />
        </div>
      </div>

      <div className="mt-3">
        <label htmlFor="gen-instructions" className="mb-1 block text-xs font-bold text-ink-soft">
          Extra instructions (optional)
        </label>
        <Textarea
          id="gen-instructions"
          rows={2}
          value={instructions}
          onChange={(event) => setInstructions(event.target.value)}
          placeholder="e.g. Focus on the poem's central theme and simple vocabulary"
        />
      </div>

      {error && (
        <Alert tone="error" className="mt-3">
          {error}
        </Alert>
      )}
      {job && (
        <Alert tone="success" className="mt-3">
          Generation job <strong>{String(job.id).slice(0, 8)}</strong> started. Follow its progress on the{' '}
          <Link to="/admin/jobs" className="font-bold underline">
            Processing jobs
          </Link>{' '}
          page, then review the drafts.
        </Alert>
      )}

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button variant="sun" onClick={submit} loading={generate.isPending} disabled={total <= 0}>
          <Sparkles size={16} aria-hidden="true" /> Generate{' '}
          {total > 0 ? `${total} draft${total === 1 ? '' : 's'}` : 'drafts'}
        </Button>
        <span className="text-xs text-ink-muted">Written drafts use 2-mark and 4-mark questions.</span>
      </div>
    </Card>
  );
}

export default function ChapterEditorPage() {
  const { chapterId } = useParams();
  const navigate = useNavigate();
  const query = useAdminChapter(chapterId);
  const updateChapter = useUpdateChapter();
  const deleteChapter = useDeleteChapter();
  const deleteContent = useDeleteContent();
  const [contentModal, setContentModal] = useState(null); // null | {content?: object}
  const [deleteChapterOpen, setDeleteChapterOpen] = useState(false);
  const [contentToDelete, setContentToDelete] = useState(null);
  const [toast, setToast] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionDetails, setActionDetails] = useState([]);

  if (query.isLoading) return <PageLoader label="Opening chapter…" />;
  if (query.isError) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/chapters"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" /> All chapters
        </Link>
        <ErrorState error={query.error} onRetry={query.refetch} />
      </div>
    );
  }

  const chapter = query.data;
  const isPublished = chapter.status === 'published';
  const sortedContent = [...chapter.content].sort((a, b) => a.order_index - b.order_index);

  const togglePublish = () => {
    setActionError('');
    setActionDetails([]);
    updateChapter.mutate(
      { id: chapter.id, payload: { status: isPublished ? 'draft' : 'published' } },
      {
        onSuccess: () =>
          setToast({
            tone: 'success',
            message: isPublished
              ? 'Chapter unpublished and hidden from students.'
              : 'Chapter published. Now publish its approved questions.',
          }),
        onError: (err) => {
          setActionError(getErrorMessage(err));
          setActionDetails(err?.errors || []);
        },
      },
    );
  };

  const confirmDeleteContent = () => {
    if (!contentToDelete) return;
    deleteContent.mutate(contentToDelete.id, {
      onSuccess: () => {
        setToast({ tone: 'success', message: 'Reading section deleted.' });
        setContentToDelete(null);
      },
      onError: (err) => {
        setActionError(getErrorMessage(err));
        setContentToDelete(null);
      },
    });
  };

  const confirmDeleteChapter = () => {
    deleteChapter.mutate(chapter.id, {
      onSuccess: () => {
        navigate('/admin/chapters', { replace: true });
      },
      onError: (err) => {
        setActionError(getErrorMessage(err));
        setDeleteChapterOpen(false);
      },
    });
  };

  return (
    <div className="animate-fade-up">
      <Link
        to="/admin/chapters"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden="true" /> All chapters
      </Link>

      <PageHeader
        eyebrow={`Unit ${chapter.chapter_number} · ${chapter.textbook_title}`}
        title={chapter.title}
        description={chapter.description || undefined}
        actions={
          <>
            <Link to={`/admin/questions?chapter_id=${chapter.id}`}>
              <Button variant="secondary" size="md">
                <ListChecks size={16} aria-hidden="true" /> Questions ({chapter.question_counts.total})
              </Button>
            </Link>
            <Button
              variant={isPublished ? 'secondary' : 'success'}
              onClick={togglePublish}
              loading={updateChapter.isPending && updateChapter.variables?.id === chapter.id}
              disabled={!isPublished && chapter.publish_errors.length > 0}
              title={!isPublished && chapter.publish_errors.length > 0 ? chapter.publish_errors.join(' · ') : undefined}
            >
              {isPublished ? (
                <>
                  <EyeOff size={16} aria-hidden="true" /> Unpublish chapter
                </>
              ) : (
                <>
                  <Eye size={16} aria-hidden="true" /> Publish chapter
                </>
              )}
            </Button>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-2">
        <StatusBadge status={chapter.status} />
        <Badge tone="neutral">
          {chapter.content_count} reading section{chapter.content_count === 1 ? '' : 's'}
        </Badge>
        <Badge tone="neutral">
          {chapter.question_counts.mcq} MCQ · {chapter.question_counts.fill_blank} fill blank ·{' '}
          {chapter.question_counts.written} written
        </Badge>
        {chapter.start_page && (
          <Badge tone="neutral">
            Pages {chapter.start_page}
            {chapter.end_page ? `–${chapter.end_page}` : ''}
          </Badge>
        )}
      </div>

      {!isPublished && chapter.publish_errors.length > 0 && (
        <Alert tone="warning" title="Fix these before publishing" className="mb-5">
          <ul className="list-disc pl-4 text-xs">
            {chapter.publish_errors.map((error, i) => (
              <li key={i}>{error}</li>
            ))}
          </ul>
        </Alert>
      )}

      {actionError && (
        <Alert tone="error" title="Action failed" className="mb-5">
          <p>{actionError}</p>
          {actionDetails.length > 0 && (
            <ul className="mt-1 list-disc pl-4 text-xs">
              {actionDetails.map((d, i) => (
                <li key={i}>{d}</li>
              ))}
            </ul>
          )}
        </Alert>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="min-w-0 space-y-5">
          <section>
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink sm:text-lg">
                <FileText size={18} className="text-brand-600" aria-hidden="true" /> Reading sections
              </h2>
              <Button size="sm" onClick={() => setContentModal({ content: null })}>
                <Plus size={15} aria-hidden="true" /> Add section
              </Button>
            </div>
            {sortedContent.length === 0 ? (
              <EmptyState
                icon={BookOpen}
                title="No reading material yet"
                description="Add at least one section so students can read the lesson and so you can publish the chapter."
                action={
                  <Button onClick={() => setContentModal({ content: null })}>
                    <Plus size={15} aria-hidden="true" /> Add first section
                  </Button>
                }
              />
            ) : (
              <div className="space-y-3">
                {sortedContent.map((section, index) => (
                  <Card key={section.id} className="p-4 sm:p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="flex h-6 w-6 items-center justify-center rounded-md bg-brand-50 text-[11px] font-extrabold text-brand-700">
                            {index + 1}
                          </span>
                          <h3 className="text-sm font-extrabold text-ink">
                            {section.title || `Reading section ${index + 1}`}
                          </h3>
                          <Badge tone="neutral">{section.content_type}</Badge>
                          {(section.source_page_start || section.source_page_end) && (
                            <Badge tone="neutral">
                              {section.source_page_start &&
                              section.source_page_end &&
                              section.source_page_start !== section.source_page_end
                                ? `Pages ${section.source_page_start}–${section.source_page_end}`
                                : `Page ${section.source_page_start || section.source_page_end}`}
                            </Badge>
                          )}
                        </div>
                        <p className="mt-2 line-clamp-4 text-sm leading-relaxed whitespace-pre-wrap text-ink-soft">
                          {section.content_en}
                        </p>
                        {section.content_ta && (
                          <p className="font-tamil mt-1.5 line-clamp-2 text-sm text-ink-soft">{section.content_ta}</p>
                        )}
                      </div>
                      <div className="flex shrink-0 gap-1.5">
                        <button
                          type="button"
                          onClick={() => setContentModal({ content: section })}
                          className="rounded-lg p-2 text-ink-muted transition hover:bg-brand-50 hover:text-brand-700"
                          aria-label={`Edit section ${index + 1}`}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setContentToDelete(section)}
                          className="rounded-lg p-2 text-ink-muted transition hover:bg-rose-50 hover:text-rose-700"
                          aria-label={`Delete section ${index + 1}`}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>
                  </Card>
                ))}
              </div>
            )}
          </section>

          <GenerateQuestionsCard chapterId={chapter.id} />

          <Card className="border-rose-200 p-5">
            <h2 className="text-sm font-extrabold text-rose-800">Danger zone</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">
              Deleting this chapter removes its reading sections and all of its questions (including published ones).
              Student results from submitted tests remain available because tests store snapshots.
            </p>
            <Button variant="dangerSoft" size="sm" className="mt-3" onClick={() => setDeleteChapterOpen(true)}>
              <Trash2 size={14} aria-hidden="true" /> Delete chapter
            </Button>
          </Card>
        </div>

        <div className="space-y-5">
          <ChapterDetailsForm
            key={chapter.updated_at || chapter.id}
            chapter={chapter}
            onSaved={() => setToast({ tone: 'success', message: 'Chapter details saved.' })}
          />
          <Card className="p-5">
            <h2 className="text-sm font-extrabold text-ink">Publishing checklist</h2>
            <ul className="mt-3 space-y-2 text-xs leading-relaxed text-ink-soft">
              <li className="flex gap-2">
                <span className={chapter.content_count > 0 ? 'text-mint-600' : 'text-sun-600 font-bold'}>
                  {chapter.content_count > 0 ? '✓' : '1.'}
                </span>
                Chapter has at least one reading section.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-brand-600">2.</span> Chapter is published.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-brand-600">3.</span> Questions are complete (MCQs need English &amp;
                Tamil explanations for all four options) and approved.
              </li>
              <li className="flex gap-2">
                <span className="font-bold text-brand-600">4.</span> Approved questions are published (see Publishing).
              </li>
            </ul>
            <Link to="/admin/review" className="mt-4 inline-flex text-xs font-bold text-brand-700 hover:underline">
              Go to Review queue →
            </Link>
          </Card>
        </div>
      </div>

      {contentModal && (
        <ContentModal
          key={contentModal.content?.id || 'new'}
          open
          onClose={() => setContentModal(null)}
          chapterId={chapter.id}
          content={contentModal.content || null}
          defaultOrder={sortedContent.length}
          onSaved={() => {
            setToast({
              tone: 'success',
              message: contentModal?.content ? 'Reading section updated.' : 'Reading section added.',
            });
            setContentModal(null);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(contentToDelete)}
        title="Delete this reading section?"
        message="This reading section will be removed from the chapter. This cannot be undone."
        confirmLabel="Delete section"
        loading={deleteContent.isPending}
        onConfirm={confirmDeleteContent}
        onClose={() => setContentToDelete(null)}
      />
      <ConfirmDialog
        open={deleteChapterOpen}
        title="Delete this chapter?"
        message={`“${chapter.title}” and all of its reading sections and questions will be permanently deleted.`}
        confirmLabel="Delete chapter"
        loading={deleteChapter.isPending}
        onConfirm={confirmDeleteChapter}
        onClose={() => setDeleteChapterOpen(false)}
      />
      <Toast message={toast?.message} tone={toast?.tone} onClose={() => setToast(null)} />
    </div>
  );
}
