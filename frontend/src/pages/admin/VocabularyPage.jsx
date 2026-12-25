import { useState } from 'react';
import { Languages, Pencil, Plus, Search, Trash2, Volume2 } from 'lucide-react';

import {
  useAdminChapters,
  useAdminVocabulary,
  useCreateVocabulary,
  useDeleteVocabulary,
  useUpdateVocabulary,
  useUpdateVocabularyStatus,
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
  StatCard,
  Textarea,
  Toast,
} from '../../components/ui';
import { getErrorMessage } from '../../services/apiClient';
import { speakText } from '../../utils/tts';

const EMPTY_FORM = {
  word: '',
  meaning_en: '',
  meaning_ta: '',
  synonymsText: '',
  example_sentence: '',
  example_sentence_ta: '',
  difficulty: 'easy',
  lesson_number: '',
  chapter_id: '',
  status: 'draft',
};

const UNIT_OPTIONS = [
  { value: '1', label: 'Unit 1: Two Gentlemen of Verona' },
  { value: '2', label: 'Unit 2: A Nice Cup of Tea' },
  { value: '3', label: 'Unit 3: In Celebration of Being Alive' },
  { value: '4', label: 'Unit 4: The Summit' },
  { value: '5', label: 'Unit 5: The Chair' },
  { value: '6', label: 'Unit 6: On the Rule of the Road' },
];

function speakWord(word) {
  speakText(word, { speed: 'normal' });
}

export default function VocabularyPage() {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [lessonFilter, setLessonFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [toast, setToast] = useState(null);

  const query = useAdminVocabulary({
    search: search.trim() || undefined,
    status: statusFilter || undefined,
    difficulty: difficultyFilter || undefined,
    lesson_number: lessonFilter || undefined,
  });
  const chaptersQuery = useAdminChapters();
  const createWord = useCreateVocabulary();
  const updateWord = useUpdateVocabulary();
  const updateStatus = useUpdateVocabularyStatus();
  const deleteWord = useDeleteVocabulary();

  const openCreate = () => {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError('');
    setModalOpen(true);
  };

  const openEdit = (item) => {
    setEditing(item);
    setForm({
      word: item.word || '',
      meaning_en: item.meaning_en || '',
      meaning_ta: item.meaning_ta || '',
      synonymsText: (item.synonyms || []).join(', '),
      example_sentence: item.example_sentence || '',
      example_sentence_ta: item.example_sentence_ta || '',
      difficulty: item.difficulty || 'easy',
      lesson_number: item.lesson_number ? String(item.lesson_number) : '',
      chapter_id: item.chapter_id || '',
      status: item.status || 'draft',
    });
    setFormError('');
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFormError('');
    const synonyms = form.synonymsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const payload = {
      word: form.word,
      meaning_en: form.meaning_en,
      meaning_ta: form.meaning_ta || null,
      synonyms,
      example_sentence: form.example_sentence || null,
      example_sentence_ta: form.example_sentence_ta || null,
      difficulty: form.difficulty,
      lesson_number: form.lesson_number ? Number(form.lesson_number) : null,
      chapter_id: form.chapter_id || null,
    };
    try {
      if (editing) {
        await updateWord.mutateAsync({ id: editing.id, payload });
        setToast({ tone: 'success', message: `Updated "${form.word}".` });
      } else {
        await createWord.mutateAsync({ ...payload, status: form.status });
        setToast({ tone: 'success', message: `Added "${form.word}".` });
      }
      setModalOpen(false);
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  const handleTogglePublish = async (item) => {
    const next = item.status === 'published' ? 'draft' : 'published';
    try {
      await updateStatus.mutateAsync({ id: item.id, status: next });
      setToast({
        tone: 'success',
        message: next === 'published' ? `"${item.word}" published.` : `"${item.word}" moved to draft.`,
      });
    } catch (err) {
      setToast({ tone: 'error', message: getErrorMessage(err) });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteWord.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      setToast({ tone: 'success', message: 'Vocabulary word deleted.' });
    } catch (err) {
      setToast({ tone: 'error', message: getErrorMessage(err) });
    }
  };

  if (query.isLoading) return <PageLoader label="Loading vocabulary…" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;

  const { items, total, published_count: publishedCount, draft_count: draftCount } = query.data;
  const chapters = chaptersQuery.data || [];

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Admin"
        title="Vocabulary"
        description="Add words with simple English & Tamil meanings and synonyms. Published words power Synonyms Practice and Listen & Spell."
        actions={
          <Button onClick={openCreate}>
            <Plus size={16} aria-hidden="true" /> Add word
          </Button>
        }
      />

      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <StatCard label="Total words" value={total} icon={Languages} tone="brand" />
        <StatCard label="Published" value={publishedCount} hint="Visible to students" icon={Languages} tone="mint" />
        <StatCard label="Drafts" value={draftCount} hint="Admin only" icon={Languages} tone="sun" />
      </div>

      {publishedCount < 4 && (
        <Alert tone="warning" className="mt-4" title="Add at least 4 published words">
          Synonyms Practice needs at least 4 published words to create four answer options automatically.
        </Alert>
      )}

      <div className="mt-6 flex flex-wrap gap-3">
        <div className="relative min-w-[220px] flex-1">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search word or meaning…"
            className="pl-10"
            aria-label="Search vocabulary"
          />
        </div>
        <Select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="w-40"
          aria-label="Filter by status"
        >
          <option value="">All statuses</option>
          <option value="published">Published</option>
          <option value="draft">Draft</option>
        </Select>
        <Select
          value={difficultyFilter}
          onChange={(e) => setDifficultyFilter(e.target.value)}
          className="w-40"
          aria-label="Filter by difficulty"
        >
          <option value="">All levels</option>
          <option value="easy">Easy</option>
          <option value="medium">Medium</option>
          <option value="hard">Hard</option>
        </Select>
        <Select
          value={lessonFilter}
          onChange={(e) => setLessonFilter(e.target.value)}
          className="w-48"
          aria-label="Filter by unit"
        >
          <option value="">All units</option>
          {UNIT_OPTIONS.map((u) => (
            <option key={u.value} value={u.value}>
              {u.label}
            </option>
          ))}
        </Select>
      </div>

      <section className="mt-6">
        {items.length === 0 ? (
          <EmptyState
            icon={Languages}
            title="No vocabulary words yet"
            description="Add your first word with its English meaning, Tamil meaning, and synonyms."
            action={<Button onClick={openCreate}>Add first word</Button>}
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-paper/60 text-[11px] font-bold tracking-wide text-ink-muted uppercase">
                  <tr>
                    <th className="px-4 py-3">Word</th>
                    <th className="px-4 py-3">Meanings</th>
                    <th className="px-4 py-3">Synonyms</th>
                    <th className="px-4 py-3">Level</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-ink">{item.word}</span>
                          <button
                            type="button"
                            onClick={() => speakWord(item.word)}
                            className="rounded-lg p-1 text-ink-muted hover:bg-brand-50 hover:text-brand-700"
                            aria-label={`Listen to ${item.word}`}
                            title="Play pronunciation"
                          >
                            <Volume2 size={15} />
                          </button>
                        </div>
                        {item.lesson_number && (
                          <p className="mt-0.5 text-[11px] font-semibold text-brand-700">
                            Unit {item.lesson_number}
                            {item.lesson_title ? ` · ${item.lesson_title}` : ''}
                          </p>
                        )}
                        {item.chapter_title && <p className="text-[11px] text-ink-muted">{item.chapter_title}</p>}
                      </td>
                      <td className="max-w-[260px] px-4 py-3">
                        <p className="text-xs text-ink">{item.meaning_en}</p>
                        {item.meaning_ta && (
                          <p className="font-tamil mt-0.5 text-xs text-ink-soft">{item.meaning_ta}</p>
                        )}
                        {item.example_sentence_ta && (
                          <p className="font-tamil mt-1 text-[11px] text-brand-700">{item.example_sentence_ta}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-soft">
                        {(item.synonyms || []).length > 0 ? item.synonyms.join(', ') : '—'}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone="neutral">{item.difficulty}</Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={item.status === 'published' ? 'mint' : 'sun'}>
                          {item.status === 'published' ? 'Published' : 'Draft'}
                        </Badge>
                        {item.status === 'draft' && item.publish_errors?.length > 0 && (
                          <p className="mt-1 text-[11px] text-amber-700">{item.publish_errors[0]}</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleTogglePublish(item)}
                            disabled={updateStatus.isPending}
                          >
                            {item.status === 'published' ? 'Unpublish' : 'Publish'}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => openEdit(item)}
                            aria-label={`Edit ${item.word}`}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(item)}
                            aria-label={`Delete ${item.word}`}
                            className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit "${editing.word}"` : 'Add vocabulary word'}
        description="Word capitalization is preserved exactly for case-sensitive Listen & Spell checking."
        size="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          {formError && <Alert tone="error">{formError}</Alert>}
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Word" htmlFor="vocab-word" required hint="Case-sensitive (e.g. Vacation)">
              <div className="flex gap-2">
                <Input
                  id="vocab-word"
                  required
                  value={form.word}
                  onChange={(e) => setForm({ ...form, word: e.target.value })}
                  placeholder="Vacation"
                />
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => speakWord(form.word)}
                  aria-label="Preview pronunciation"
                >
                  <Volume2 size={16} />
                </Button>
              </div>
            </Field>
            <Field label="Difficulty" htmlFor="vocab-difficulty">
              <Select
                id="vocab-difficulty"
                value={form.difficulty}
                onChange={(e) => setForm({ ...form, difficulty: e.target.value })}
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </Select>
            </Field>
          </div>
          <Field label="Simple English meaning" htmlFor="vocab-meaning-en" required>
            <Textarea
              id="vocab-meaning-en"
              rows={2}
              required
              value={form.meaning_en}
              onChange={(e) => setForm({ ...form, meaning_en: e.target.value })}
              placeholder="A period spent away from work or school"
            />
          </Field>
          <Field label="Simple Tamil meaning" htmlFor="vocab-meaning-ta" hint="Required before publishing">
            <Input
              id="vocab-meaning-ta"
              value={form.meaning_ta}
              onChange={(e) => setForm({ ...form, meaning_ta: e.target.value })}
              placeholder="விடுமுறை"
            />
          </Field>
          <Field
            label="Synonyms (comma separated)"
            htmlFor="vocab-synonyms"
            hint="Required before publishing (e.g. Holiday, Break, Leave)"
          >
            <Input
              id="vocab-synonyms"
              value={form.synonymsText}
              onChange={(e) => setForm({ ...form, synonymsText: e.target.value })}
              placeholder="Holiday, Break, Leave"
            />
          </Field>
          <Field label="Example sentence" htmlFor="vocab-example">
            <Input
              id="vocab-example"
              value={form.example_sentence}
              onChange={(e) => setForm({ ...form, example_sentence: e.target.value })}
              placeholder="We went on vacation."
            />
          </Field>
          <Field label="Example sentence (Tamil)" htmlFor="vocab-example-ta">
            <Input
              id="vocab-example-ta"
              value={form.example_sentence_ta}
              onChange={(e) => setForm({ ...form, example_sentence_ta: e.target.value })}
              placeholder="நாங்கள் விடுமுறைக்குச் சென்றோம்."
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="PDF Unit (1–6)" htmlFor="vocab-unit">
              <Select
                id="vocab-unit"
                value={form.lesson_number}
                onChange={(e) => setForm({ ...form, lesson_number: e.target.value })}
              >
                <option value="">No unit assigned</option>
                {UNIT_OPTIONS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Chapter (optional)" htmlFor="vocab-chapter">
              <Select
                id="vocab-chapter"
                value={form.chapter_id}
                onChange={(e) => setForm({ ...form, chapter_id: e.target.value })}
              >
                <option value="">No specific chapter</option>
                {chapters.map((ch) => (
                  <option key={ch.id} value={ch.id}>
                    Ch. {ch.chapter_number}: {ch.title}
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          {!editing && (
            <Field label="Initial status" htmlFor="vocab-status">
              <Select
                id="vocab-status"
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value })}
              >
                <option value="draft">Draft</option>
                <option value="published">Publish now</option>
              </Select>
            </Field>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={createWord.isPending || updateWord.isPending}>
              {editing ? 'Save changes' : 'Add word'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete vocabulary word?"
        description={`Delete "${deleteTarget?.word}" and all student attempts for this word?`}
        confirmLabel="Delete word"
        tone="danger"
        loading={deleteWord.isPending}
      />

      {toast && <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />}
    </div>
  );
}
