import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, Check, CheckCircle2, Save, Send, Trash2, XCircle } from 'lucide-react';

import {
  useAdminChapters,
  useAdminQuestion,
  useCreateQuestion,
  useDeleteQuestion,
  useQuestionAction,
  useUpdateQuestion,
} from '../../features/admin/hooks';
import {
  Alert,
  Button,
  Card,
  ConfirmDialog,
  ErrorState,
  Field,
  Input,
  PageHeader,
  PageLoader,
  Select,
  Textarea,
  Toast,
} from '../../components/ui';
import { ProvenanceBadge, StatusBadge } from '../../components/learning';
import { getErrorMessage } from '../../services/apiClient';
import { cn } from '../../utils/cn';

const OPTION_LABELS = ['A', 'B', 'C', 'D'];
const EMPTY_OPTIONS = OPTION_LABELS.map((label) => ({
  option_label: label,
  text_en: '',
  text_ta: '',
  explanation_en: '',
  explanation_ta: '',
  is_correct: label === 'A',
}));

const splitLines = (text) =>
  (text || '')
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

const emptyToNull = (value) => {
  const trimmed = (value || '').trim();
  return trimmed || '';
};

const schema = z
  .object({
    chapter_id: z.string().min(1, 'Choose a chapter'),
    question_type: z.enum(['mcq', 'fill_blank', 'written']),
    prompt: z.string().trim().min(3, 'Write the question text').max(4000, 'Question text is too long'),
    prompt_ta: z.string().optional(),
    marks: z.coerce.number().int().min(1, 'Marks must be at least 1').max(10, 'Marks look too high'),
    difficulty: z.enum(['easy', 'medium', 'hard']),
    is_important: z.boolean().optional(),
    explanation_en: z.string().optional(),
    explanation_ta: z.string().optional(),
    model_answer_en: z.string().optional(),
    model_answer_ta: z.string().optional(),
    accepted_answers_text: z.string().optional(),
    keywords_text: z.string().optional(),
    expected_points_text: z.string().optional(),
    source_page: z.union([z.literal(''), z.coerce.number().int().min(1, 'Page must be 1 or more')]).optional(),
    source_reference: z.string().optional(),
    options: z
      .array(
        z.object({
          option_label: z.string(),
          text_en: z.string(),
          text_ta: z.string().optional(),
          explanation_en: z.string().optional(),
          explanation_ta: z.string().optional(),
          is_correct: z.boolean(),
        }),
      )
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.question_type === 'mcq') {
      const options = data.options || [];
      options.forEach((option, index) => {
        if (!option.text_en || !option.text_en.trim()) {
          ctx.addIssue({
            code: z.ZodIssueCode.custom,
            path: ['options', index, 'text_en'],
            message: `Option ${option.option_label} text is required`,
          });
        }
      });
      if (options.filter((option) => option.is_correct).length !== 1) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['options'], message: 'Choose exactly one correct option' });
      }
    }
    if (data.question_type === 'fill_blank' && !(data.model_answer_en || '').trim()) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['model_answer_en'], message: 'Enter the correct answer' });
    }
    if (data.question_type === 'written') {
      if (![2, 4].includes(Number(data.marks))) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          path: ['marks'],
          message: 'Written questions must be 2 or 4 marks',
        });
      }
      if (!(data.model_answer_en || '').trim()) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['model_answer_en'], message: 'Write the model answer' });
      }
    }
  });

function emptyForm(chapterId = '') {
  return {
    chapter_id: chapterId,
    question_type: 'mcq',
    prompt: '',
    prompt_ta: '',
    marks: 1,
    difficulty: 'medium',
    is_important: false,
    explanation_en: '',
    explanation_ta: '',
    model_answer_en: '',
    model_answer_ta: '',
    accepted_answers_text: '',
    keywords_text: '',
    expected_points_text: '',
    source_page: '',
    source_reference: '',
    options: EMPTY_OPTIONS.map((option) => ({ ...option })),
  };
}

function questionToForm(question) {
  const options = OPTION_LABELS.map((label) => {
    const existing = (question.options || []).find((option) => option.option_label === label);
    return {
      option_label: label,
      text_en: existing?.text_en || '',
      text_ta: existing?.text_ta || '',
      explanation_en: existing?.explanation_en || '',
      explanation_ta: existing?.explanation_ta || '',
      is_correct: Boolean(existing?.is_correct),
    };
  });
  return {
    chapter_id: question.chapter_id,
    question_type: question.question_type,
    prompt: question.prompt || '',
    prompt_ta: question.prompt_ta || '',
    marks: question.marks,
    difficulty: question.difficulty || 'medium',
    is_important: Boolean(question.is_important),
    explanation_en: question.explanation_en || '',
    explanation_ta: question.explanation_ta || '',
    model_answer_en: question.model_answer_en || '',
    model_answer_ta: question.model_answer_ta || '',
    accepted_answers_text: (question.accepted_answers || []).join('\n'),
    keywords_text: (question.keywords || []).join('\n'),
    expected_points_text: (question.expected_points || []).join('\n'),
    source_page: question.source_page ?? '',
    source_reference: question.source_reference || '',
    options,
  };
}

export default function QuestionEditPage() {
  const { questionId } = useParams();
  const isNew = questionId === 'new';
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const questionQuery = useAdminQuestion(questionId);
  const chaptersQuery = useAdminChapters();
  const createQuestion = useCreateQuestion();
  const updateQuestion = useUpdateQuestion();
  const deleteQuestion = useDeleteQuestion();
  const questionAction = useQuestionAction();

  const [toast, setToast] = useState(null);
  const [saveError, setSaveError] = useState('');
  const [saveDetails, setSaveDetails] = useState([]);
  const [actionError, setActionError] = useState('');
  const [actionDetails, setActionDetails] = useState([]);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [pendingAction, setPendingAction] = useState('');
  const initializedFor = useRef(null);

  const chapters = chaptersQuery.data || [];
  const question = isNew ? null : questionQuery.data;

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors, isDirty },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: emptyForm(searchParams.get('chapter_id') || ''),
  });

  useEffect(() => {
    if (isNew) {
      if (initializedFor.current !== 'new') {
        initializedFor.current = 'new';
        reset(emptyForm(searchParams.get('chapter_id') || ''));
      }
      return;
    }
    if (question && initializedFor.current !== question.id) {
      initializedFor.current = question.id;
      reset(questionToForm(question));
    }
  }, [isNew, question, reset, searchParams]);

  // eslint-disable-next-line react-hooks/incompatible-library -- React Hook Form watch is intentionally used for conditional fields
  const questionType = watch('question_type');
  const marks = watch('marks');
  const options = watch('options') || [];

  if (!isNew && questionQuery.isLoading) return <PageLoader label="Loading question…" />;
  if (!isNew && questionQuery.isError) {
    return (
      <div className="space-y-4">
        <Link
          to="/admin/questions"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
        >
          <ArrowLeft size={16} aria-hidden="true" /> Question bank
        </Link>
        <ErrorState error={questionQuery.error} onRetry={questionQuery.refetch} />
      </div>
    );
  }

  const changeType = (nextType) => {
    setValue('question_type', nextType, { shouldDirty: true });
    if (nextType === 'mcq') setValue('marks', 1, { shouldDirty: true });
    else if (nextType === 'fill_blank')
      setValue('marks', [1, 2].includes(Number(marks)) ? Number(marks) : 1, { shouldDirty: true });
    else setValue('marks', [2, 4].includes(Number(marks)) ? Number(marks) : 2, { shouldDirty: true });
  };

  const setCorrectOption = (index) => {
    OPTION_LABELS.forEach((_, i) => {
      setValue(`options.${i}.is_correct`, i === index, { shouldDirty: true, shouldValidate: true });
    });
  };

  const buildPayload = (values) => {
    const base = {
      prompt: values.prompt.trim(),
      prompt_ta: emptyToNull(values.prompt_ta) || null,
      marks: Number(values.marks),
      difficulty: values.difficulty,
      is_important: Boolean(values.is_important),
      explanation_en: emptyToNull(values.explanation_en) || null,
      explanation_ta: emptyToNull(values.explanation_ta) || null,
      model_answer_en: emptyToNull(values.model_answer_en) || null,
      model_answer_ta: emptyToNull(values.model_answer_ta) || null,
      accepted_answers: splitLines(values.accepted_answers_text),
      keywords: splitLines(values.keywords_text),
      expected_points: splitLines(values.expected_points_text),
      source_page:
        values.source_page === '' || values.source_page === undefined || values.source_page === null
          ? null
          : Number(values.source_page),
      source_reference: emptyToNull(values.source_reference) || null,
    };
    if (isNew) {
      base.chapter_id = values.chapter_id;
      base.question_type = values.question_type;
      base.options =
        values.question_type === 'mcq'
          ? (values.options || []).map((option) => ({
              option_label: option.option_label,
              text_en: option.text_en.trim(),
              text_ta: emptyToNull(option.text_ta) || null,
              explanation_en: emptyToNull(option.explanation_en) || null,
              explanation_ta: emptyToNull(option.explanation_ta) || null,
              is_correct: Boolean(option.is_correct),
            }))
          : [];
    } else if (values.question_type === 'mcq') {
      base.options = (values.options || []).map((option) => ({
        option_label: option.option_label,
        text_en: option.text_en.trim(),
        text_ta: emptyToNull(option.text_ta) || null,
        explanation_en: emptyToNull(option.explanation_en) || null,
        explanation_ta: emptyToNull(option.explanation_ta) || null,
        is_correct: Boolean(option.is_correct),
      }));
    }
    return base;
  };

  const onSubmit = async (values) => {
    setSaveError('');
    setSaveDetails([]);
    const payload = buildPayload(values);
    try {
      if (isNew) {
        const created = await createQuestion.mutateAsync(payload);
        setToast({ tone: 'success', message: 'Question created as a draft for review.' });
        navigate(`/admin/questions/${created.id}`, { replace: true });
      } else {
        const updated = await updateQuestion.mutateAsync({ id: questionId, payload });
        initializedFor.current = updated.id;
        reset(questionToForm(updated));
        setToast({
          tone: 'success',
          message:
            updated.status === 'pending_review'
              ? 'Changes saved. Edited questions return to review.'
              : 'Changes saved.',
        });
      }
    } catch (error) {
      setSaveError(getErrorMessage(error));
      setSaveDetails(error?.errors || []);
    }
  };

  const runAction = (action, label) => {
    setActionError('');
    setActionDetails([]);
    setPendingAction(action);
    questionAction.mutate(
      { id: questionId, action },
      {
        onSuccess: () => setToast({ tone: 'success', message: label }),
        onError: (error) => {
          setActionError(getErrorMessage(error));
          setActionDetails(error?.errors || []);
        },
        onSettled: () => setPendingAction(''),
      },
    );
  };

  const confirmDelete = () => {
    deleteQuestion.mutate(questionId, {
      onSuccess: () => {
        setDeleteOpen(false);
        navigate('/admin/questions', { replace: true });
      },
      onError: (error) => {
        setActionError(getErrorMessage(error));
        setDeleteOpen(false);
      },
    });
  };

  const marksOptions = questionType === 'mcq' ? [1] : questionType === 'fill_blank' ? [1, 2] : [2, 4];
  const saving = createQuestion.isPending || updateQuestion.isPending;
  const status = question?.status;

  const statusActions = [];
  if (question) {
    if (status === 'draft' || status === 'rejected')
      statusActions.push({ action: 'submit_review', label: 'Submit for review', variant: 'primary', icon: Send });
    if (status === 'pending_review' || status === 'approved')
      statusActions.push({ action: 'reject', label: 'Reject', variant: 'dangerSoft', icon: XCircle });
    if (status === 'pending_review')
      statusActions.push({
        action: 'approve',
        label: 'Approve',
        variant: 'success',
        icon: CheckCircle2,
        disabled: !question.can_approve,
        title: question.approval_errors.join(' · '),
      });
    if (status === 'approved')
      statusActions.push({
        action: 'publish',
        label: 'Publish question',
        variant: 'success',
        icon: Send,
        disabled: !question.can_publish,
        title: question.validation_errors.join(' · '),
      });
    if (status === 'published')
      statusActions.push({ action: 'unpublish', label: 'Unpublish', variant: 'secondary', icon: XCircle });
    if (!['archived', 'published'].includes(status))
      statusActions.push({ action: 'archive', label: 'Archive', variant: 'ghost', icon: Trash2 });
  }

  return (
    <div className="mx-auto max-w-4xl animate-fade-up">
      <Link
        to="/admin/questions"
        className="mb-4 inline-flex items-center gap-1.5 text-sm font-semibold text-ink-soft hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden="true" /> Question bank
      </Link>

      <PageHeader
        eyebrow={isNew ? 'Question bank' : `Question #${String(questionId).slice(0, 8)}`}
        title={isNew ? 'Create a question' : 'Edit and review question'}
        description={
          isNew
            ? 'Create an MCQ, fill-in-the-blank or written question. It starts as pending review and is not visible to students until approved and published.'
            : question?.chapter_title
              ? `Chapter: Unit ${question.chapter_number} — ${question.chapter_title}`
              : undefined
        }
        actions={
          question && (
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={question.status} />
              <ProvenanceBadge provenance={question.provenance} />
            </div>
          )
        }
      />

      {question?.provenance === 'ai_generated' && (
        <Alert tone="warning" className="mb-4">
          <span className="inline-flex items-start gap-2">
            <AlertTriangle size={15} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>
              This draft was generated by AI from the chapter text. Check every question, option explanation (English
              &amp; Tamil) and the source page against the textbook before approving.{' '}
              {question.generation_job_id ? `Generation job ${String(question.generation_job_id).slice(0, 8)}.` : ''}
            </span>
          </span>
        </Alert>
      )}

      {question && question.validation_errors.length > 0 && (
        <Alert
          tone={question.approval_errors.length > 0 ? 'warning' : 'info'}
          title={
            question.approval_errors.length > 0
              ? 'Complete these issues before approving'
              : 'Next step before students can see this'
          }
          className="mb-4"
        >
          <ul className="list-disc space-y-0.5 pl-4 text-xs">
            {question.validation_errors.map((issue, idx) => (
              <li key={idx}>{issue}</li>
            ))}
          </ul>
        </Alert>
      )}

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

      {question && statusActions.length > 0 && (
        <Card className="mb-5 flex flex-wrap items-center gap-2 p-4">
          <span className="mr-1 text-xs font-bold text-ink-soft">Review &amp; publishing:</span>
          {statusActions.map((item) => {
            const Icon = item.icon;
            return (
              <Button
                key={item.action}
                variant={item.variant}
                size="sm"
                disabled={item.disabled || (questionAction.isPending && pendingAction !== item.action)}
                loading={pendingAction === item.action}
                title={item.title || undefined}
                onClick={() => runAction(item.action, `${item.label} done.`)}
              >
                <Icon size={14} aria-hidden="true" /> {item.label}
              </Button>
            );
          })}
          <Button
            variant="ghost"
            size="sm"
            className="ml-auto text-rose-700 hover:bg-rose-50"
            onClick={() => setDeleteOpen(true)}
          >
            <Trash2 size={14} aria-hidden="true" /> Delete
          </Button>
        </Card>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 text-base font-extrabold text-ink">Question</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Chapter" htmlFor="q-chapter-select" error={errors.chapter_id?.message} required>
              {isNew ? (
                <Select id="q-chapter-select" {...register('chapter_id')}>
                  <option value="">Choose a chapter…</option>
                  {chapters.map((chapter) => (
                    <option key={chapter.id} value={chapter.id}>
                      Unit {chapter.chapter_number}: {chapter.title} ({chapter.textbook_title})
                    </option>
                  ))}
                </Select>
              ) : (
                <Input
                  id="q-chapter-select"
                  value={`Unit ${question.chapter_number}: ${question.chapter_title}`}
                  disabled
                  readOnly
                />
              )}
            </Field>
            <Field label="Question type" htmlFor="q-type-select" error={errors.question_type?.message} required>
              {isNew ? (
                <Select id="q-type-select" value={questionType} onChange={(event) => changeType(event.target.value)}>
                  <option value="mcq">MCQ (four options)</option>
                  <option value="fill_blank">Fill in the blanks</option>
                  <option value="written">Written answer (2 or 4 marks)</option>
                </Select>
              ) : (
                <Input
                  id="q-type-select"
                  value={
                    questionType === 'mcq'
                      ? 'MCQ (four options)'
                      : questionType === 'fill_blank'
                        ? 'Fill in the blanks'
                        : 'Written answer'
                  }
                  disabled
                  readOnly
                />
              )}
            </Field>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Field label="Marks" htmlFor="q-marks" error={errors.marks?.message} required>
              <Select id="q-marks" {...register('marks', { valueAsNumber: true })} disabled={questionType === 'mcq'}>
                {marksOptions.map((value) => (
                  <option key={value} value={value}>
                    {value} mark{value === 1 ? '' : 's'}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Difficulty" htmlFor="q-difficulty" error={errors.difficulty?.message}>
              <Select id="q-difficulty" {...register('difficulty')}>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </Select>
            </Field>
            <div className="flex items-end pb-1">
              <label
                htmlFor="q-important"
                className="inline-flex cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink"
              >
                <input
                  id="q-important"
                  type="checkbox"
                  className="h-4 w-4 rounded border-line text-brand-600 accent-brand-600"
                  {...register('is_important')}
                />
                Mark as important question
              </label>
            </div>
          </div>

          <div className="mt-4 space-y-4">
            <Field label="Question text" htmlFor="q-prompt" error={errors.prompt?.message} required>
              <Textarea
                id="q-prompt"
                rows={3}
                placeholder="Write the question clearly in simple English…"
                {...register('prompt')}
              />
            </Field>
            <Field
              label="Tamil translation of the question (optional)"
              htmlFor="q-prompt-ta"
              error={errors.prompt_ta?.message}
            >
              <Textarea
                id="q-prompt-ta"
                rows={2}
                className="font-tamil"
                placeholder="கேள்வியின் தமிழ் வடிவம் (விருப்பம்)"
                {...register('prompt_ta')}
              />
            </Field>
          </div>
        </Card>

        {questionType === 'mcq' && (
          <Card className="p-5 sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-base font-extrabold text-ink">Options &amp; explanations</h2>
                <p className="mt-0.5 text-xs text-ink-soft">Four options are required. Mark exactly one as correct.</p>
              </div>
              {errors.options?.message && (
                <span className="text-xs font-semibold text-rose-700">{errors.options.message}</span>
              )}
            </div>
            <div className="space-y-4">
              {OPTION_LABELS.map((label, index) => {
                const option = options[index] || {};
                const optionErrors = errors.options?.[index];
                return (
                  <div
                    key={label}
                    className={cn(
                      'rounded-2xl border p-4',
                      option.is_correct ? 'border-mint-300 bg-mint-50/40' : 'border-line bg-paper/40',
                    )}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <span className="flex items-center gap-2">
                        <span
                          className={cn(
                            'flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold',
                            option.is_correct ? 'bg-mint-600 text-white' : 'bg-white text-ink-soft ring-1 ring-line',
                          )}
                        >
                          {label}
                        </span>
                        <span className="text-sm font-bold text-ink">Option {label}</span>
                      </span>
                      <button
                        type="button"
                        onClick={() => setCorrectOption(index)}
                        className={cn(
                          'inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-bold transition',
                          option.is_correct
                            ? 'border-mint-600 bg-mint-600 text-white'
                            : 'border-line bg-white text-ink-soft hover:border-mint-300 hover:text-mint-700',
                        )}
                        aria-pressed={Boolean(option.is_correct)}
                      >
                        {option.is_correct ? <Check size={13} aria-hidden="true" /> : null}{' '}
                        {option.is_correct ? 'Correct answer' : 'Mark as correct'}
                      </button>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field
                        label="Option text (English)"
                        htmlFor={`option-${label}-en`}
                        error={optionErrors?.text_en?.message}
                      >
                        <Input id={`option-${label}-en`} {...register(`options.${index}.text_en`)} />
                      </Field>
                      <Field label="Option text (Tamil, optional)" htmlFor={`option-${label}-ta`}>
                        <Input
                          id={`option-${label}-ta`}
                          className="font-tamil"
                          {...register(`options.${index}.text_ta`)}
                        />
                      </Field>
                      <Field
                        label="Why this option is right or wrong (English)"
                        htmlFor={`option-${label}-exp-en`}
                        hint="Required before publishing."
                      >
                        <Textarea
                          id={`option-${label}-exp-en`}
                          rows={2}
                          {...register(`options.${index}.explanation_en`)}
                        />
                      </Field>
                      <Field
                        label="Tamil explanation for this option"
                        htmlFor={`option-${label}-exp-ta`}
                        hint="தமிழ் விளக்கம் — வெளியிடுவதற்கு முன் அவசியம்."
                      >
                        <Textarea
                          id={`option-${label}-exp-ta`}
                          rows={2}
                          className="font-tamil"
                          {...register(`options.${index}.explanation_ta`)}
                        />
                      </Field>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        {questionType === 'fill_blank' && (
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-base font-extrabold text-ink">Fill in the blanks answer</h2>
            <div className="space-y-4">
              <Field
                label="Correct answer"
                htmlFor="q-fill-correct"
                error={errors.model_answer_en?.message}
                hint="Write the missing word or phrase. Use ______ in the question text to show the blank."
                required
              >
                <Input id="q-fill-correct" {...register('model_answer_en')} />
              </Field>
              <Field
                label="Accepted alternative answers (one per line)"
                htmlFor="q-fill-accepted"
                hint="The correct answer above is always accepted. Add other valid spellings here, e.g. “mom”, “amma”."
              >
                <Textarea id="q-fill-accepted" rows={3} {...register('accepted_answers_text')} />
              </Field>
              <Field label="Simple English explanation" htmlFor="q-fill-exp-en" hint="Required before approval.">
                <Textarea id="q-fill-exp-en" rows={2} {...register('explanation_en')} />
              </Field>
              <Field label="Tamil explanation" htmlFor="q-fill-exp-ta" hint="Required before approval.">
                <Textarea id="q-fill-exp-ta" rows={2} className="font-tamil" {...register('explanation_ta')} />
              </Field>
            </div>
          </Card>
        )}

        {questionType === 'written' && (
          <Card className="p-5 sm:p-6">
            <h2 className="mb-4 text-base font-extrabold text-ink">Written answer &amp; model answer</h2>
            <div className="space-y-4">
              <Field
                label="Model answer (English)"
                htmlFor="q-written-model-en"
                error={errors.model_answer_en?.message}
                required
              >
                <Textarea id="q-written-model-en" rows={4} {...register('model_answer_en')} />
              </Field>
              <Field label="Model answer (Tamil)" htmlFor="q-written-model-ta">
                <Textarea id="q-written-model-ta" rows={3} className="font-tamil" {...register('model_answer_ta')} />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label="Important keywords (one per line)"
                  htmlFor="q-written-keywords"
                  hint="Required before approval."
                >
                  <Textarea id="q-written-keywords" rows={4} {...register('keywords_text')} />
                </Field>
                <Field
                  label="Expected answer points (one per line)"
                  htmlFor="q-written-points"
                  hint="Required before approval."
                >
                  <Textarea id="q-written-points" rows={4} {...register('expected_points_text')} />
                </Field>
              </div>
              <Field label="Simple English explanation" htmlFor="q-written-exp-en" hint="Required before approval.">
                <Textarea id="q-written-exp-en" rows={2} {...register('explanation_en')} />
              </Field>
              <Field label="Tamil explanation" htmlFor="q-written-exp-ta" hint="Required before approval.">
                <Textarea id="q-written-exp-ta" rows={2} className="font-tamil" {...register('explanation_ta')} />
              </Field>
            </div>
          </Card>
        )}

        {questionType === 'mcq' && (
          <Card className="p-5 sm:p-6">
            <h2 className="mb-1 text-base font-extrabold text-ink">General answer explanation (optional)</h2>
            <p className="mb-4 text-xs text-ink-soft">
              Every option already has its own explanation above. This appears as “Why this is the answer” after the
              student answers.
            </p>
            <div className="grid gap-3 md:grid-cols-2">
              <Field label="Simple English explanation" htmlFor="q-mcq-exp-en">
                <Textarea id="q-mcq-exp-en" rows={2} {...register('explanation_en')} />
              </Field>
              <Field label="Tamil explanation" htmlFor="q-mcq-exp-ta">
                <Textarea id="q-mcq-exp-ta" rows={2} className="font-tamil" {...register('explanation_ta')} />
              </Field>
            </div>
          </Card>
        )}

        <Card className="p-5 sm:p-6">
          <h2 className="mb-1 text-base font-extrabold text-ink">Source reference</h2>
          <p className="mb-4 text-xs text-ink-soft">
            Where the question comes from in the textbook. A page number or reference is required before publishing.
          </p>
          <div className="grid gap-4 sm:grid-cols-[160px_1fr]">
            <Field label="Source page" htmlFor="q-source-page" error={errors.source_page?.message}>
              <Input id="q-source-page" type="number" min={1} {...register('source_page')} />
            </Field>
            <Field
              label="Source reference"
              htmlFor="q-source-ref"
              hint="e.g. “Textbook page 12, paragraph 3” or “Poem 1, stanza 2”."
            >
              <Input id="q-source-ref" placeholder="Textbook page …" {...register('source_reference')} />
            </Field>
          </div>
        </Card>

        {saveError && (
          <Alert tone="error" title="Could not save question">
            <p>{saveError}</p>
            {saveDetails.length > 0 && (
              <ul className="mt-1 list-disc pl-4 text-xs">
                {saveDetails.map((d, i) => (
                  <li key={i}>{d}</li>
                ))}
              </ul>
            )}
          </Alert>
        )}

        <div className="sticky bottom-20 z-10 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white/95 px-4 py-3 shadow-lift backdrop-blur-md md:bottom-4">
          <p className="text-xs text-ink-muted">
            {isNew
              ? 'New questions start as pending review.'
              : isDirty
                ? 'You have unsaved changes.'
                : 'All changes saved.'}
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/admin/questions">
              <Button variant="secondary">Cancel</Button>
            </Link>
            <Button type="submit" loading={saving} disabled={!isNew && !isDirty}>
              <Save size={16} aria-hidden="true" /> {isNew ? 'Create question' : 'Save changes'}
            </Button>
          </div>
        </div>
      </form>

      <ConfirmDialog
        open={deleteOpen}
        title="Delete this question?"
        message="The question and its options/explanations will be permanently deleted. Tests that already used this question keep their own snapshot."
        confirmLabel="Delete question"
        loading={deleteQuestion.isPending}
        onConfirm={confirmDelete}
        onClose={() => setDeleteOpen(false)}
      />
      <Toast message={toast?.message} tone={toast?.tone} onClose={() => setToast(null)} />
    </div>
  );
}
