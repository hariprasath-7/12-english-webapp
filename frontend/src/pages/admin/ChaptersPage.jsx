import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BookMarked, Eye, EyeOff, Plus, Settings2, Trash2 } from 'lucide-react';

import {
  useAdminChapters,
  useAdminTextbooks,
  useCreateChapter,
  useDeleteChapter,
  useUpdateChapter,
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

const chapterSchema = z
  .object({
    textbook_id: z.string().min(1, 'Choose a textbook'),
    chapter_number: z.coerce.number().int('Use a whole number').min(0, 'Cannot be negative').max(200, 'Too large'),
    title: z.string().trim().min(2, 'Enter a chapter title').max(300, 'Title is too long'),
    description: z.string().trim().max(2000, 'Description is too long').optional(),
    start_page: z.union([z.literal(''), z.coerce.number().int().min(1, 'Must be 1 or more')]).optional(),
    end_page: z.union([z.literal(''), z.coerce.number().int().min(1, 'Must be 1 or more')]).optional(),
  })
  .refine((data) => !data.start_page || !data.end_page || Number(data.start_page) <= Number(data.end_page), {
    message: 'End page must be greater than or equal to start page',
    path: ['end_page'],
  });

function CreateChapterModal({ open, onClose, textbooks, onCreated }) {
  const createChapter = useCreateChapter();
  const [serverError, setServerError] = useState('');
  const [details, setDetails] = useState([]);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(chapterSchema),
    defaultValues: {
      textbook_id: textbooks[0]?.id || '',
      chapter_number: 1,
      title: '',
      description: '',
      start_page: '',
      end_page: '',
    },
  });

  const onSubmit = async (values) => {
    setServerError('');
    setDetails([]);
    const payload = {
      textbook_id: values.textbook_id,
      chapter_number: Number(values.chapter_number),
      title: values.title.trim(),
      description: values.description?.trim() || null,
      start_page: values.start_page === '' || values.start_page === undefined ? null : Number(values.start_page),
      end_page: values.end_page === '' || values.end_page === undefined ? null : Number(values.end_page),
    };
    try {
      const chapter = await createChapter.mutateAsync(payload);
      onCreated(chapter);
    } catch (error) {
      setServerError(getErrorMessage(error));
      setDetails(error?.errors || []);
    }
  };

  return (
    <Modal
      open={open}
      onClose={createChapter.isPending ? undefined : onClose}
      title="Create a chapter"
      description="Add a chapter manually if the PDF did not detect it, or to organise content yourself."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={createChapter.isPending}>
            Cancel
          </Button>
          <Button type="submit" form="create-chapter-form" loading={createChapter.isPending}>
            Create chapter
          </Button>
        </>
      }
    >
      <form id="create-chapter-form" onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Textbook" htmlFor="new-chapter-textbook" error={errors.textbook_id?.message} required>
          <Select id="new-chapter-textbook" {...register('textbook_id')}>
            <option value="">Choose a textbook…</option>
            {textbooks.map((textbook) => (
              <option key={textbook.id} value={textbook.id}>
                {textbook.title}
              </option>
            ))}
          </Select>
        </Field>
        <div className="grid gap-4 sm:grid-cols-[110px_1fr]">
          <Field label="Number" htmlFor="new-chapter-number" error={errors.chapter_number?.message} required>
            <Input id="new-chapter-number" type="number" min={0} {...register('chapter_number')} />
          </Field>
          <Field label="Title" htmlFor="new-chapter-title" error={errors.title?.message} required>
            <Input id="new-chapter-title" placeholder="e.g. The Portrait of a Lady" {...register('title')} />
          </Field>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Start page (optional)" htmlFor="new-chapter-start" error={errors.start_page?.message}>
            <Input id="new-chapter-start" type="number" min={1} {...register('start_page')} />
          </Field>
          <Field label="End page (optional)" htmlFor="new-chapter-end" error={errors.end_page?.message}>
            <Input id="new-chapter-end" type="number" min={1} {...register('end_page')} />
          </Field>
        </div>
        <Field label="Description (optional)" htmlFor="new-chapter-description" error={errors.description?.message}>
          <Textarea id="new-chapter-description" rows={2} {...register('description')} />
        </Field>
        {serverError && (
          <Alert tone="error">
            {serverError}
            {details.length > 0 && (
              <ul className="mt-1 list-disc pl-4 text-xs">
                {details.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
          </Alert>
        )}
      </form>
    </Modal>
  );
}

export default function ChaptersPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const textbookFilter = searchParams.get('textbook_id') || '';
  const [statusFilter, setStatusFilter] = useState('');
  const [createOpen, setCreateOpen] = useState(false);
  const [toToast, setToast] = useState(null);
  const [actionError, setActionError] = useState('');
  const [actionDetails, setActionDetails] = useState([]);
  const [toDelete, setToDelete] = useState(null);

  const textbooksQuery = useAdminTextbooks();
  const textbooks = textbooksQuery.data || [];
  const chaptersQuery = useAdminChapters({ textbook_id: textbookFilter || undefined });
  const updateChapter = useUpdateChapter();
  const deleteChapter = useDeleteChapter();

  const chapters = (chaptersQuery.data || []).filter((chapter) => !statusFilter || chapter.status === statusFilter);

  const setTextbookFilter = (value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set('textbook_id', value);
    else next.delete('textbook_id');
    setSearchParams(next, { replace: true });
  };

  const togglePublish = (chapter) => {
    setActionError('');
    setActionDetails([]);
    const nextStatus = chapter.status === 'published' ? 'draft' : 'published';
    updateChapter.mutate(
      { id: chapter.id, payload: { status: nextStatus } },
      {
        onSuccess: () =>
          setToast({
            tone: 'success',
            message:
              nextStatus === 'published'
                ? 'Chapter published. Students can now see it.'
                : 'Chapter unpublished and hidden from students.',
          }),
        onError: (error) => {
          setActionError(getErrorMessage(error));
          setActionDetails(error?.errors || []);
        },
      },
    );
  };

  const confirmDelete = () => {
    if (!toDelete) return;
    deleteChapter.mutate(toDelete.id, {
      onSuccess: () => {
        setToast({ tone: 'success', message: `Chapter “${toDelete.title}” deleted.` });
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
        title="Chapters"
        description="Organise chapters and reading sections across textbooks. Open a chapter to edit content, generate question drafts and publish it."
        actions={
          <Button onClick={() => setCreateOpen(true)} disabled={textbooks.length === 0}>
            <Plus size={16} aria-hidden="true" /> New chapter
          </Button>
        }
      />

      <Card className="mb-5 flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="filter-textbook" className="mb-1 block text-xs font-bold text-ink-soft">
            Textbook
          </label>
          <Select
            id="filter-textbook"
            value={textbookFilter}
            onChange={(event) => setTextbookFilter(event.target.value)}
          >
            <option value="">All textbooks</option>
            {textbooks.map((textbook) => (
              <option key={textbook.id} value={textbook.id}>
                {textbook.title}
              </option>
            ))}
          </Select>
        </div>
        <div className="sm:w-48">
          <label htmlFor="filter-status" className="mb-1 block text-xs font-bold text-ink-soft">
            Status
          </label>
          <Select id="filter-status" value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}>
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
          </Select>
        </div>
      </Card>

      {actionError && (
        <Alert tone="error" title="Action failed" className="mb-4">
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

      {chaptersQuery.isLoading && <PageLoader label="Loading chapters…" />}
      {chaptersQuery.isError && <ErrorState error={chaptersQuery.error} onRetry={chaptersQuery.refetch} />}

      {!chaptersQuery.isLoading && !chaptersQuery.isError && chapters.length === 0 && (
        <EmptyState
          icon={BookMarked}
          title={textbooks.length === 0 ? 'Upload a textbook first' : 'No chapters found'}
          description={
            textbooks.length === 0
              ? 'Chapter extraction happens automatically after you upload a textbook PDF.'
              : 'Upload and process a textbook, or create a chapter manually.'
          }
          action={
            textbooks.length === 0 ? (
              <Link to="/admin/textbooks">
                <Button>Go to textbooks</Button>
              </Link>
            ) : (
              <Button variant="secondary" onClick={() => setCreateOpen(true)}>
                Create chapter
              </Button>
            )
          }
        />
      )}

      <div className="space-y-3">
        {chapters.map((chapter) => {
          const errorCount = chapter.publish_errors.length;
          const publishing = updateChapter.isPending && updateChapter.variables?.id === chapter.id;
          return (
            <Card key={chapter.id} data-testid="chapter-card" className="p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-xs font-extrabold text-brand-700">
                      {chapter.chapter_number}
                    </span>
                    <h2 className="text-base font-extrabold text-ink">{chapter.title}</h2>
                    <StatusBadge status={chapter.status} />
                  </div>
                  <p className="mt-1 text-xs text-ink-muted">
                    {chapter.textbook_title}
                    {chapter.start_page
                      ? ` · pages ${chapter.start_page}${chapter.end_page ? `–${chapter.end_page}` : ''}`
                      : ''}
                  </p>
                  {chapter.description && (
                    <p className="mt-1.5 max-w-2xl text-sm text-ink-soft">{chapter.description}</p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-1.5 text-xs font-semibold">
                    <Badge tone={chapter.content_count > 0 ? 'brand' : 'sun'}>
                      {chapter.content_count} reading section{chapter.content_count === 1 ? '' : 's'}
                    </Badge>
                    <Badge tone="neutral">{chapter.question_counts.mcq} MCQ</Badge>
                    <Badge tone="neutral">{chapter.question_counts.fill_blank} fill blank</Badge>
                    <Badge tone="neutral">{chapter.question_counts.written} written</Badge>
                  </div>
                  {chapter.status === 'draft' && errorCount > 0 && (
                    <div className="mt-3 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-xs text-sun-700">
                      <span className="font-bold">Not ready to publish yet: </span>
                      {chapter.publish_errors.join(' · ')}
                    </div>
                  )}
                </div>
                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link to={`/admin/chapters/${chapter.id}`}>
                    <Button variant="primary" size="sm">
                      <Settings2 size={14} aria-hidden="true" /> Open chapter
                    </Button>
                  </Link>
                  <Button
                    variant={chapter.status === 'published' ? 'secondary' : 'success'}
                    size="sm"
                    onClick={() => togglePublish(chapter)}
                    loading={publishing}
                    disabled={chapter.status === 'draft' && errorCount > 0}
                    title={
                      chapter.status === 'draft' && errorCount > 0 ? chapter.publish_errors.join(' · ') : undefined
                    }
                  >
                    {chapter.status === 'published' ? (
                      <>
                        <EyeOff size={14} aria-hidden="true" /> Unpublish
                      </>
                    ) : (
                      <>
                        <Eye size={14} aria-hidden="true" /> Publish
                      </>
                    )}
                  </Button>
                  <Button variant="dangerSoft" size="sm" onClick={() => setToDelete(chapter)}>
                    <Trash2 size={14} aria-hidden="true" /> Delete
                  </Button>
                </div>
              </div>
            </Card>
          );
        })}
      </div>

      {createOpen && (
        <CreateChapterModal
          open
          onClose={() => setCreateOpen(false)}
          textbooks={textbooks}
          onCreated={(chapter) => {
            setCreateOpen(false);
            setToast({ tone: 'success', message: 'Chapter created. Add reading content next.' });
            navigate(`/admin/chapters/${chapter.id}`);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(toDelete)}
        title="Delete this chapter?"
        message={
          toDelete ? `“${toDelete.title}” and all its reading sections and questions will be permanently deleted.` : ''
        }
        confirmLabel="Delete chapter"
        loading={deleteChapter.isPending}
        onConfirm={confirmDelete}
        onClose={() => setToDelete(null)}
      />
      <Toast message={toToast?.message} tone={toToast?.tone} onClose={() => setToast(null)} />
    </div>
  );
}
