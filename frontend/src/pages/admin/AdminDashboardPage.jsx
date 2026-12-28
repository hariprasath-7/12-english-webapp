import { Link } from 'react-router-dom';
import {
  ArrowLeftRight,
  ArrowRight,
  BookMarked,
  BookOpen,
  ClipboardCheck,
  FileStack,
  FileText,
  FileUp,
  Languages,
  Send,
  Users,
} from 'lucide-react';

import { useAdminDashboard } from '../../features/admin/hooks';
import { Card, ErrorState, PageHeader, PageLoader, StatCard } from '../../components/ui';
import { StatusBadge } from '../../components/learning';
import { formatDate, formatRelative } from '../../utils/format';

const JOB_LABELS = { process_textbook: 'Textbook processing', generate_questions: 'Question generation' };

export default function AdminDashboardPage() {
  const query = useAdminDashboard();

  if (query.isLoading) return <PageLoader label="Loading admin dashboard…" />;
  if (query.isError) return <ErrorState error={query.error} onRetry={query.refetch} />;

  const data = query.data;
  const totalPublishedItems =
    (data.vocabulary_published ?? 0) +
    (data.antonyms_published ?? 0) +
    (data.paragraphs_published ?? 0) +
    (data.poetry_published ?? 0) +
    (data.one_marks_published ?? 0) +
    (data.prose_qa_published ?? 0) +
    (data.grammar_published ?? 0) +
    (data.spot_errors_published ?? 0);

  return (
    <div className="animate-fade-up">
      <PageHeader
        eyebrow="Admin"
        title="Content dashboard"
        description={`${totalPublishedItems} published learning items ready for students across Synonyms, Antonyms, One-Marks, Prose Q&A, Grammar, Spot Errors, Poem Q&A/ERC, and 5-Mark Paragraphs.`}
      />

      {/* Primary live student content metrics */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Students"
          value={data.students_total ?? 0}
          hint={`${data.students_active ?? 0} active`}
          icon={Users}
          tone="brand"
        />
        <StatCard
          label="Synonyms"
          value={data.vocabulary_published ?? 0}
          hint="Units 1–6 · PDF"
          icon={Languages}
          tone="mint"
        />
        <StatCard
          label="Antonyms"
          value={data.antonyms_published ?? 0}
          hint="12 sets of 5 · PDF"
          icon={ArrowLeftRight}
          tone="sun"
        />
        <StatCard
          label="5-Mark Paragraphs"
          value={data.paragraphs_published ?? 0}
          hint="Prose · Poem · Supp"
          icon={FileText}
          tone="brand"
        />
      </div>

      {/* Compact secondary row for textbooks & extraction workflow */}
      <div className="mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:gap-4 xl:grid-cols-4">
        <StatCard
          label="Poem Q&A / ERC"
          value={data.poetry_published ?? 0}
          hint="6 Poems · Q.21–26 & 31–33"
          icon={BookMarked}
          tone="mint"
        />
        <StatCard
          label="One-Marks"
          value={data.one_marks_published ?? 0}
          hint="15 Topics · PDF P4–14"
          icon={FileStack}
          tone="sun"
        />
        <StatCard
          label="Prose Q&A / Grammar"
          value={(data.prose_qa_published ?? 0) + (data.grammar_published ?? 0) + (data.spot_errors_published ?? 0)}
          hint={`${data.prose_qa_published ?? 0} Prose · ${data.grammar_published ?? 0} Gram · ${data.spot_errors_published ?? 0} Errors`}
          icon={BookOpen}
          tone="brand"
        />
        <StatCard
          label="Questions"
          value={data.questions_total}
          hint={`${data.questions_pending_review} pending · ${data.questions_published} live`}
          icon={ClipboardCheck}
          tone="neutral"
        />
        <StatCard
          label="Jobs"
          value={data.jobs_running}
          hint={`${data.jobs_failed} failed`}
          icon={BookOpen}
          tone={data.jobs_failed > 0 ? 'rose' : 'neutral'}
        />
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Link to="/admin/textbooks" className="group">
          <Card className="h-full p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
              <FileUp size={18} aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-bold text-ink">Upload textbook</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
              Add a PDF, extract chapters and questions automatically.
            </p>
          </Card>
        </Link>
        <Link to="/admin/review" className="group">
          <Card className="h-full p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sun-50 text-sun-600">
              <ClipboardCheck size={18} aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-bold text-ink">Review queue</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
              {data.questions_pending_review > 0
                ? `${data.questions_pending_review} question${data.questions_pending_review === 1 ? '' : 's'} waiting for review.`
                : 'Nothing waiting right now.'}
            </p>
          </Card>
        </Link>
        <Link to="/admin/publishing" className="group">
          <Card className="h-full p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-mint-50 text-mint-600">
              <Send size={18} aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-bold text-ink">Publishing</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
              Publish chapters and approved questions to students.
            </p>
          </Card>
        </Link>
        <Link to="/admin/chapters" className="group">
          <Card className="h-full p-4 transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-lift">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-paper-deep text-ink-soft">
              <BookMarked size={18} aria-hidden="true" />
            </span>
            <p className="mt-3 text-sm font-bold text-ink">Chapters & content</p>
            <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
              Edit reading sections and generate question drafts.
            </p>
          </Card>
        </Link>
      </div>

      <section className="mt-8">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-extrabold tracking-tight text-ink sm:text-lg">Recent processing jobs</h2>
          <Link
            to="/admin/jobs"
            className="inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:underline"
          >
            All jobs <ArrowRight size={13} aria-hidden="true" />
          </Link>
        </div>
        {data.recent_jobs.length === 0 ? (
          <Card className="p-6 text-center text-sm text-ink-muted">
            No processing jobs yet. Upload a textbook PDF to get started.
          </Card>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line bg-paper/60 text-[11px] font-bold tracking-wide text-ink-muted uppercase">
                  <tr>
                    <th className="px-4 py-2.5">Job</th>
                    <th className="px-4 py-2.5">Status</th>
                    <th className="px-4 py-2.5">Progress</th>
                    <th className="px-4 py-2.5">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.recent_jobs.map((job) => (
                    <tr key={job.id}>
                      <td className="px-4 py-3">
                        <p className="font-semibold text-ink">{JOB_LABELS[job.job_type] || job.job_type}</p>
                        <p className="text-[11px] text-ink-muted">{formatDate(job.created_at, { withTime: true })}</p>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={job.status} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <div className="h-1.5 w-24 overflow-hidden rounded-full bg-paper-deep">
                            <div className="h-full rounded-full bg-brand-500" style={{ width: `${job.progress}%` }} />
                          </div>
                          <span className="text-xs font-semibold text-ink-muted">{job.progress}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-ink-muted">{formatRelative(job.created_at)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        )}
      </section>

      <Card className="mt-8 border-brand-100 bg-brand-50/40 p-4 text-sm text-brand-900">
        <p className="font-bold">How content reaches students</p>
        <p className="mt-1 text-xs leading-relaxed text-brand-900/80">
          Upload PDF → processing extracts chapters &amp; draft questions → generate AI drafts (optional) → review &amp;
          complete every question → publish the chapter → publish questions. AI-generated and extracted questions are
          never published automatically. Store only official textbook PDFs you are allowed to use.
        </p>
      </Card>
    </div>
  );
}
