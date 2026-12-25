import { useState } from 'react';
import { Eye, Search, Trash2, UserCheck, UserPlus, UserX, Users } from 'lucide-react';

import {
  useAdminStudent,
  useAdminStudents,
  useDeletePreRegistered,
  useDeleteStudent,
  usePreRegisterStudent,
  useUpdateStudentStatus,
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
  StatCard,
  Toast,
} from '../../components/ui';
import { getErrorMessage } from '../../services/apiClient';
import { formatDate } from '../../utils/format';

export default function StudentsPage() {
  const [search, setSearch] = useState('');
  const [addOpen, setAddOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [formError, setFormError] = useState('');
  const [viewId, setViewId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deletePreTarget, setDeletePreTarget] = useState(null);
  const [toast, setToast] = useState(null);

  const query = useAdminStudents({ search: search.trim() || undefined });
  const detailQuery = useAdminStudent(viewId);
  const preRegister = usePreRegisterStudent();
  const deletePre = useDeletePreRegistered();
  const updateStatus = useUpdateStudentStatus();
  const deleteStudent = useDeleteStudent();

  const handleAdd = async (e) => {
    e.preventDefault();
    setFormError('');
    try {
      await preRegister.mutateAsync({ email, full_name: fullName || undefined });
      setAddOpen(false);
      setEmail('');
      setFullName('');
      setToast({ tone: 'success', message: 'Student email added. It will link automatically when they sign in.' });
    } catch (err) {
      setFormError(getErrorMessage(err));
    }
  };

  const handleToggleActive = async (student) => {
    try {
      await updateStatus.mutateAsync({ id: student.id, is_active: !student.is_active });
      setToast({
        tone: 'success',
        message: student.is_active ? 'Student deactivated.' : 'Student activated.',
      });
    } catch (err) {
      setToast({ tone: 'error', message: getErrorMessage(err) });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteStudent.mutateAsync(deleteTarget.id);
      setDeleteTarget(null);
      setToast({ tone: 'success', message: 'Student removed.' });
    } catch (err) {
      setToast({ tone: 'error', message: getErrorMessage(err) });
    }
  };

  const handleDeletePre = async () => {
    if (!deletePreTarget) return;
    try {
      await deletePre.mutateAsync(deletePreTarget.id);
      setDeletePreTarget(null);
      setToast({ tone: 'success', message: 'Pending student email removed.' });
    } catch (err) {
      setToast({ tone: 'error', message: getErrorMessage(err) });
    }
  };

  if (query.isLoading) return <PageLoader label="Loading students…" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;

  const { students, pre_registered: preRegistered, total_students: total, active_students: active } = query.data;

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Admin"
        title="Students"
        description="View registered students, pre-add student emails, activate or deactivate accounts, and check basic scores."
        actions={
          <Button onClick={() => setAddOpen(true)}>
            <UserPlus size={16} aria-hidden="true" /> Add student
          </Button>
        }
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatCard label="Registered" value={total} icon={Users} tone="brand" />
        <StatCard label="Active" value={active} icon={UserCheck} tone="mint" />
        <StatCard label="Pending invite" value={preRegistered.length} icon={UserPlus} tone="neutral" />
      </div>

      <div className="mt-6 max-w-md">
        <div className="relative">
          <Search
            size={16}
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
            aria-hidden="true"
          />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email…"
            className="pl-10"
            aria-label="Search students"
          />
        </div>
      </div>

      <section className="mt-6">
        <h2 className="mb-3 text-base font-extrabold text-ink">Registered students</h2>
        {students.length === 0 ? (
          <EmptyState
            icon={Users}
            title="No students found"
            description="Students appear here automatically after they sign in with Google."
          />
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-paper/60 text-[11px] font-bold tracking-wide text-ink-muted uppercase">
                  <tr>
                    <th className="px-4 py-3">Student</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Tests</th>
                    <th className="px-4 py-3">Vocab</th>
                    <th className="px-4 py-3">Joined</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {students.map((student) => (
                    <tr key={student.id}>
                      <td className="px-4 py-3">
                        <p className="font-bold text-ink">{student.full_name || 'Student'}</p>
                        <p className="text-xs text-ink-muted">{student.email}</p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={student.is_active ? 'mint' : 'rose'}>
                          {student.is_active ? 'Active' : 'Inactive'}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-soft">
                        {student.tests_completed} done
                        {student.avg_objective_percent !== null && ` · ${student.avg_objective_percent}%`}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-soft">
                        {student.vocab_attempts > 0 ? (
                          <div className="space-y-0.5">
                            <p className="font-bold">
                              <span className="text-mint-700">✓ {student.vocab_correct ?? 0}</span>
                              <span className="mx-1.5 text-line">|</span>
                              <span className="text-rose-600">✗ {student.vocab_wrong ?? 0}</span>
                            </p>
                            <p className="text-[11px] text-ink-muted">
                              {student.vocab_attempts} total
                              {student.vocab_accuracy_percent !== null && ` · ${student.vocab_accuracy_percent}%`}
                            </p>
                          </div>
                        ) : (
                          'Not started'
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-muted">{formatDate(student.created_at)}</td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button variant="secondary" size="sm" onClick={() => setViewId(student.id)}>
                            <Eye size={14} aria-hidden="true" /> View
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => handleToggleActive(student)}
                            disabled={updateStatus.isPending}
                          >
                            {student.is_active ? (
                              <>
                                <UserX size={14} aria-hidden="true" /> Deactivate
                              </>
                            ) : (
                              <>
                                <UserCheck size={14} aria-hidden="true" /> Activate
                              </>
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDeleteTarget(student)}
                            aria-label={`Delete ${student.email}`}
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

      {preRegistered.length > 0 && (
        <section className="mt-8">
          <h2 className="mb-3 text-base font-extrabold text-ink">Pre-added emails (waiting for first login)</h2>
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-paper/60 text-[11px] font-bold tracking-wide text-ink-muted uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Name / Email</th>
                    <th className="px-4 py-2.5">Added</th>
                    <th className="px-4 py-2.5 text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {preRegistered.map((row) => (
                    <tr key={row.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{row.full_name || 'Pending student'}</p>
                        <p className="text-xs text-ink-muted">{row.email}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-muted">{formatDate(row.created_at)}</td>
                      <td className="px-4 py-3 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setDeletePreTarget(row)}
                          className="text-rose-600 hover:bg-rose-50"
                          aria-label={`Remove ${row.email}`}
                        >
                          <Trash2 size={14} aria-hidden="true" />
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </section>
      )}

      {/* Pre-register modal */}
      <Modal
        open={addOpen}
        onClose={() => {
          setAddOpen(false);
          setFormError('');
        }}
        title="Add student email"
        description="Add a student's Gmail address. When they sign in with Google, their name and access status will link automatically."
      >
        <form onSubmit={handleAdd} className="space-y-4">
          {formError && <Alert tone="error">{formError}</Alert>}
          <Field label="Student email" htmlFor="student-email" required>
            <Input
              id="student-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@gmail.com"
            />
          </Field>
          <Field label="Student name" htmlFor="student-name">
            <Input
              id="student-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Optional name"
            />
          </Field>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" type="button" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={preRegister.isPending}>
              Add student
            </Button>
          </div>
        </form>
      </Modal>

      {/* Student detail modal */}
      <Modal open={Boolean(viewId)} onClose={() => setViewId(null)} title="Student details">
        {detailQuery.isLoading ? (
          <PageLoader label="Loading details…" />
        ) : detailQuery.isError ? (
          <ErrorState error={detailQuery.error} onRetry={detailQuery.refetch} />
        ) : detailQuery.data ? (
          <div className="space-y-4 text-sm">
            <div>
              <p className="text-lg font-extrabold text-ink">{detailQuery.data.full_name || 'Student'}</p>
              <p className="text-xs text-ink-muted">{detailQuery.data.email}</p>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <Card className="bg-brand-50/70 p-3 text-center">
                <p className="text-xl font-extrabold text-brand-800">{detailQuery.data.vocab_attempts}</p>
                <p className="text-[11px] font-bold text-ink-soft">Total Answered</p>
              </Card>
              <Card className="bg-mint-50 p-3 text-center">
                <p className="text-xl font-extrabold text-mint-700">{detailQuery.data.vocab_correct ?? 0}</p>
                <p className="text-[11px] font-bold text-mint-800">✓ Correct</p>
              </Card>
              <Card className="bg-rose-50 p-3 text-center">
                <p className="text-xl font-extrabold text-rose-600">{detailQuery.data.vocab_wrong ?? 0}</p>
                <p className="text-[11px] font-bold text-rose-700">✗ Wrong</p>
              </Card>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Card className="bg-paper p-3">
                <p className="text-xs text-ink-muted">Synonyms Test</p>
                <p className="mt-1 text-base font-extrabold text-ink">
                  <span className="text-mint-700">✓ {detailQuery.data.synonym_test_correct ?? 0}</span>
                  <span className="mx-1.5 text-line">|</span>
                  <span className="text-rose-600">✗ {detailQuery.data.synonym_test_wrong ?? 0}</span>
                </p>
                <p className="text-[11px] text-ink-soft">{detailQuery.data.synonym_test_attempts ?? 0} answered</p>
              </Card>
              <Card className="bg-paper p-3">
                <p className="text-xs text-ink-muted">Match Words</p>
                <p className="mt-1 text-base font-extrabold text-ink">
                  <span className="text-mint-700">✓ {detailQuery.data.match_correct ?? 0}</span>
                  <span className="mx-1.5 text-line">|</span>
                  <span className="text-rose-600">✗ {detailQuery.data.match_wrong ?? 0}</span>
                </p>
                <p className="text-[11px] text-ink-soft">{detailQuery.data.match_attempts ?? 0} matched</p>
              </Card>
              <Card className="bg-paper p-3">
                <p className="text-xs text-ink-muted">Type Synonym</p>
                <p className="mt-1 text-base font-extrabold text-ink">
                  <span className="text-mint-700">✓ {detailQuery.data.spelling_correct ?? 0}</span>
                  <span className="mx-1.5 text-line">|</span>
                  <span className="text-rose-600">✗ {detailQuery.data.spelling_wrong ?? 0}</span>
                </p>
                <p className="text-[11px] text-ink-soft">
                  {detailQuery.data.spelling_attempts} typed
                  {detailQuery.data.spelling_accuracy_percent !== null
                    ? ` · ${detailQuery.data.spelling_accuracy_percent}%`
                    : ''}
                </p>
              </Card>
              <Card className="bg-paper p-3">
                <p className="text-xs text-ink-muted">Chapter Tests</p>
                <p className="mt-1 text-base font-extrabold text-ink">{detailQuery.data.tests_completed} done</p>
                <p className="text-[11px] text-ink-soft">
                  {detailQuery.data.avg_objective_percent !== null
                    ? `${detailQuery.data.avg_objective_percent}% avg`
                    : `${detailQuery.data.study_questions_learned} learned`}
                </p>
              </Card>
            </div>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete student account?"
        description={`This will permanently remove ${deleteTarget?.email} and all of their progress, test results, and practice attempts.`}
        confirmLabel="Delete student"
        tone="danger"
        loading={deleteStudent.isPending}
      />

      <ConfirmDialog
        open={Boolean(deletePreTarget)}
        onClose={() => setDeletePreTarget(null)}
        onConfirm={handleDeletePre}
        title="Remove pre-added email?"
        description={`Remove ${deletePreTarget?.email} from the pending list?`}
        confirmLabel="Remove"
        tone="danger"
        loading={deletePre.isPending}
      />

      {toast && <Toast message={toast.message} tone={toast.tone} onClose={() => setToast(null)} />}
    </div>
  );
}
