export function formatDate(value, { withTime = false } = {}) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const options = { day: 'numeric', month: 'short', year: 'numeric' };
  if (withTime) {
    options.hour = 'numeric';
    options.minute = '2-digit';
  }
  return date.toLocaleDateString('en-IN', options);
}

export function formatRelative(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const minutes = Math.round(diffMs / 60000);
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return days === 1 ? 'Yesterday' : `${days} days ago`;
  return formatDate(value);
}

export function formatBytes(bytes) {
  if (!bytes && bytes !== 0) return '';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function initials(name, fallback = 'S') {
  const text = (name || '').trim();
  if (!text) return fallback;
  return text
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

export const QUESTION_TYPE_LABELS = {
  mcq: 'MCQ',
  fill_blank: 'Fill in the blanks',
  written: 'Written answer',
};

export const QUESTION_TYPE_SHORT = {
  mcq: 'MCQ',
  fill_blank: 'Fill blank',
  written: 'Written',
};

export const DIFFICULTY_LABELS = {
  easy: 'Easy',
  medium: 'Medium',
  hard: 'Hard',
};

export const STATUS_META = {
  draft: { label: 'Draft', tone: 'neutral' },
  pending_review: { label: 'Pending review', tone: 'sun' },
  approved: { label: 'Approved', tone: 'brand' },
  published: { label: 'Published', tone: 'mint' },
  rejected: { label: 'Rejected', tone: 'rose' },
  archived: { label: 'Archived', tone: 'neutral' },
  uploaded: { label: 'Uploaded', tone: 'neutral' },
  processing: { label: 'Processing', tone: 'sun' },
  processed: { label: 'Processed', tone: 'mint' },
  failed: { label: 'Failed', tone: 'rose' },
  queued: { label: 'Queued', tone: 'neutral' },
  running: { label: 'Running', tone: 'sun' },
  completed: { label: 'Completed', tone: 'mint' },
  in_progress: { label: 'In progress', tone: 'sun' },
  submitted: { label: 'Submitted', tone: 'mint' },
};

export const PROVENANCE_LABELS = {
  textbook: 'From textbook PDF',
  ai_generated: 'AI generated — needs review',
  admin_created: 'Created by admin',
};

export const PROVENANCE_TONES = {
  textbook: 'brand',
  ai_generated: 'sun',
  admin_created: 'neutral',
};

export const ACTIVITY_LABELS = {
  mcq_answer: 'MCQ',
  fill_blank_check: 'Fill in the blanks',
  written_reveal: 'Model answer viewed',
  written_self_assess: 'Written self-check',
  test_submitted: 'Test completed',
};

export const RESULT_LABELS = {
  correct: 'Correct',
  incorrect: 'Wrong',
  revealed: 'Viewed',
  got_it: 'Got it',
  need_practice: 'Need more practice',
  completed: 'Completed',
};

export function formatScore(score, max) {
  if (score === null || score === undefined || max === null || max === undefined) return '—';
  return `${Number(score)} / ${Number(max)}`;
}

export function shortId(id) {
  return id ? String(id).slice(0, 8) : '';
}
