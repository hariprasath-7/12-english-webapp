import { CheckCircle2, Globe2, Languages, Layers, Sparkles } from 'lucide-react';
import { Badge } from './ui';
import { cn } from '../utils/cn';
import {
  DIFFICULTY_LABELS,
  PROVENANCE_LABELS,
  PROVENANCE_TONES,
  QUESTION_TYPE_LABELS,
  STATUS_META,
} from '../utils/format';

const TYPE_TONES = { mcq: 'brand', fill_blank: 'sun', written: 'mint' };

export function QuestionTypeBadge({ type }) {
  return <Badge tone={TYPE_TONES[type] || 'neutral'}>{QUESTION_TYPE_LABELS[type] || type}</Badge>;
}

export function DifficultyBadge({ difficulty }) {
  const tones = { easy: 'mint', medium: 'sun', hard: 'rose' };
  return <Badge tone={tones[difficulty] || 'neutral'}>{DIFFICULTY_LABELS[difficulty] || difficulty}</Badge>;
}

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || { label: status, tone: 'neutral' };
  return <Badge tone={meta.tone}>{meta.label}</Badge>;
}

export function ProvenanceBadge({ provenance }) {
  return <Badge tone={PROVENANCE_TONES[provenance] || 'neutral'}>{PROVENANCE_LABELS[provenance] || provenance}</Badge>;
}

export function BilingualBlock({
  english,
  tamil,
  englishLabel = 'Simple English',
  tamilLabel = 'தமிழில் விளக்கம்',
  className,
}) {
  const hasEnglish = Boolean(english && english.trim());
  const hasTamil = Boolean(tamil && tamil.trim());
  if (!hasEnglish && !hasTamil) return null;
  return (
    <div className={cn('grid gap-3 md:grid-cols-2', className)}>
      {hasEnglish && (
        <div className="rounded-2xl border border-brand-100 bg-brand-50/60 p-4">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-brand-700 uppercase">
            <Globe2 size={14} aria-hidden="true" /> {englishLabel}
          </p>
          <p className="text-sm leading-relaxed whitespace-pre-wrap text-ink">{english}</p>
        </div>
      )}
      {hasTamil && (
        <div className="rounded-2xl border border-sun-200 bg-sun-50/70 p-4">
          <p className="mb-1.5 flex items-center gap-1.5 text-xs font-bold tracking-wide text-sun-700 uppercase">
            <Languages size={14} aria-hidden="true" /> {tamilLabel}
          </p>
          <p className="font-tamil text-sm leading-relaxed whitespace-pre-wrap text-ink">{tamil}</p>
        </div>
      )}
    </div>
  );
}

export function QuestionMeta({ type, marks, difficulty, important, source }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <QuestionTypeBadge type={type} />
      <Badge tone="neutral">
        {marks} {Number(marks) === 1 ? 'mark' : 'marks'}
      </Badge>
      {difficulty && <DifficultyBadge difficulty={difficulty} />}
      {important && (
        <Badge tone="sun">
          <Sparkles size={12} aria-hidden="true" /> Important
        </Badge>
      )}
      {source && (
        <span className="inline-flex items-center gap-1 text-xs font-medium text-ink-muted">
          <Layers size={12} aria-hidden="true" /> {source}
        </span>
      )}
    </div>
  );
}

export function FeedbackBanner({
  correct,
  correctText = 'Correct! Well done.',
  wrongText = 'Not quite — let’s learn from it.',
}) {
  return (
    <div
      className={cn(
        'flex items-start gap-3 rounded-2xl border px-4 py-3 animate-pop',
        correct ? 'border-mint-200 bg-mint-50 text-mint-800' : 'border-rose-200 bg-rose-50 text-rose-800',
      )}
      role="status"
    >
      {correct ? (
        <CheckCircle2 size={20} className="mt-0.5 shrink-0" aria-hidden="true" />
      ) : (
        <span
          className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-600 text-xs font-bold text-white"
          aria-hidden="true"
        >
          !
        </span>
      )}
      <p className="text-sm font-semibold">{correct ? correctText : wrongText}</p>
    </div>
  );
}

export function ScoreRing({ percentage, size = 140, label = 'Objective score' }) {
  const safe = Math.max(0, Math.min(100, Number(percentage) || 0));
  const stroke = 12;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;
  return (
    <div className="relative inline-flex items-center justify-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden="true">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="#f4eee4" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={safe >= 75 ? '#10b981' : safe >= 40 ? '#f98b07' : '#f43f5e'}
          strokeWidth={stroke}
          fill="none"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-3xl font-extrabold tracking-tight text-ink">
          {percentage === null || percentage === undefined ? '—' : `${Math.round(safe)}%`}
        </span>
        <span className="px-4 text-[11px] font-semibold text-ink-muted">{label}</span>
      </div>
    </div>
  );
}
