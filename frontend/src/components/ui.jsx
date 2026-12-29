import { useEffect } from 'react';
import { AlertCircle, CheckCircle2, Inbox, Loader2, RefreshCw, X } from 'lucide-react';
import { useBodyScrollLock } from '../hooks/useBodyScrollLock';
import { cn } from '../utils/cn';

const BUTTON_VARIANTS = {
  primary:
    'bg-brand-600 text-white hover:bg-brand-700 active:bg-brand-800 shadow-sm shadow-brand-600/25 ring-1 ring-brand-700/10',
  secondary:
    'bg-white text-ink border border-line hover:border-brand-200 hover:bg-paper active:bg-paper-deep shadow-[0_1px_2px_rgba(24,28,39,0.04)]',
  ghost: 'bg-transparent text-ink-soft hover:bg-brand-50 hover:text-brand-700',
  sun: 'bg-sun-400 text-ink hover:bg-sun-300 shadow-sm',
  success: 'bg-mint-600 text-white hover:bg-mint-700',
  danger: 'bg-rose-600 text-white hover:bg-rose-700',
  dangerSoft: 'bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100',
};

const BUTTON_SIZES = {
  sm: 'text-sm px-3 py-1.5 rounded-lg gap-1.5',
  md: 'text-sm px-4 py-2.5 rounded-xl gap-2',
  lg: 'text-base px-5 py-3 rounded-xl gap-2',
};

export function Button({ variant = 'primary', size = 'md', className, loading = false, disabled, children, ...props }) {
  return (
    <button
      type="button"
      className={cn(
        'inline-flex items-center justify-center font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50',
        BUTTON_VARIANTS[variant],
        BUTTON_SIZES[size],
        className,
      )}
      disabled={disabled || loading}
      {...props}
    >
      {loading && <Loader2 size={16} className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function Card({ className, children, ...props }) {
  return (
    <div className={cn('rounded-2xl border border-line bg-white shadow-soft transition-shadow', className)} {...props}>
      {children}
    </div>
  );
}

const BADGE_TONES = {
  neutral: 'bg-paper-deep text-ink-soft border-line',
  brand: 'bg-brand-50 text-brand-700 border-brand-100',
  mint: 'bg-mint-50 text-mint-800 border-mint-200',
  rose: 'bg-rose-50 text-rose-700 border-rose-200',
  sun: 'bg-sun-50 text-sun-700 border-sun-200',
  ink: 'bg-ink text-white border-ink',
};

export function Badge({ tone = 'neutral', className, children }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap',
        BADGE_TONES[tone] || BADGE_TONES.neutral,
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Spinner({ size = 20, className }) {
  return <Loader2 size={size} className={cn('animate-spin text-brand-600', className)} aria-hidden="true" />;
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 py-20 text-ink-muted" role="status">
      <Spinner size={28} />
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function FullPageLoader() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-paper">
      <div className="flex flex-col items-center gap-3 text-ink-muted" role="status">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-600 text-white shadow-lift">
          <Loader2 size={24} className="animate-spin" aria-hidden="true" />
        </div>
        <p className="text-sm font-medium">Loading Padikkalam 12…</p>
      </div>
    </div>
  );
}

export function EmptyState({ icon: Icon = Inbox, title, description, action, className }) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-dashed border-line bg-white/70 px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-600">
        <Icon size={24} aria-hidden="true" />
      </div>
      <h3 className="text-base font-bold text-ink">{title}</h3>
      {description && <p className="mt-1.5 max-w-md text-sm leading-relaxed text-ink-soft">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({ error, onRetry, className }) {
  const isAuthError = error?.status === 401 || /authentication required|sign in again/i.test(error?.message || '');
  const rawMessage = typeof error === 'string' ? error : error?.message || 'Something went wrong.';
  const message = isAuthError ? 'Your session has expired. Please sign in again to continue.' : rawMessage;
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-2xl border border-rose-200 bg-rose-50/60 px-6 py-10 text-center',
        className,
      )}
      role="alert"
    >
      <AlertCircle size={28} className="text-rose-600" aria-hidden="true" />
      <p className="mt-3 max-w-md text-sm font-medium text-rose-800">{message}</p>
      <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
        {isAuthError && (
          <a
            href="/login"
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-4 text-xs font-bold text-white transition hover:bg-brand-700"
          >
            Sign in again
          </a>
        )}
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            <RefreshCw size={14} aria-hidden="true" /> Try again
          </Button>
        )}
      </div>
    </div>
  );
}

const ALERT_TONES = {
  info: 'bg-brand-50 border-brand-100 text-brand-800',
  success: 'bg-mint-50 border-mint-200 text-mint-800',
  warning: 'bg-sun-50 border-sun-200 text-sun-700',
  error: 'bg-rose-50 border-rose-200 text-rose-800',
};

export function Alert({ tone = 'info', title, children, className }) {
  return (
    <div
      className={cn('rounded-xl border px-4 py-3 text-sm leading-relaxed', ALERT_TONES[tone], className)}
      role={tone === 'error' ? 'alert' : 'status'}
    >
      {title && <p className="font-bold">{title}</p>}
      {children && <div className={cn(title && 'mt-1')}>{children}</div>}
    </div>
  );
}

export function ProgressBar({ value = 0, tone = 'brand', className, label }) {
  const clamped = Math.max(0, Math.min(100, Number(value) || 0));
  const tones = { brand: 'bg-brand-500', mint: 'bg-mint-500', sun: 'bg-sun-400', rose: 'bg-rose-500' };
  return (
    <div
      className={cn('h-2 w-full overflow-hidden rounded-full bg-paper-deep', className)}
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(clamped)}
      aria-label={label}
    >
      <div
        className={cn('h-full rounded-full transition-all duration-500', tones[tone] || tones.brand)}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function StatCard({ label, value, hint, icon: Icon, tone = 'brand' }) {
  const tones = {
    brand: 'bg-brand-50 text-brand-600',
    mint: 'bg-mint-50 text-mint-600',
    sun: 'bg-sun-50 text-sun-600',
    rose: 'bg-rose-50 text-rose-600',
  };
  return (
    <Card className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-wide text-ink-muted uppercase">{label}</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">{value}</p>
          {hint && <p className="mt-1 text-xs text-ink-muted">{hint}</p>}
        </div>
        {Icon && (
          <div
            className={cn('flex h-10 w-10 shrink-0 items-center justify-center rounded-xl', tones[tone] || tones.brand)}
          >
            <Icon size={20} aria-hidden="true" />
          </div>
        )}
      </div>
    </Card>
  );
}

export function PageHeader({ eyebrow, title, description, actions, className }) {
  return (
    <div className={cn('mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-xs font-bold tracking-[0.14em] text-brand-600 uppercase">{eyebrow}</p>}
        <h1 className="text-2xl font-extrabold tracking-tight text-ink text-balance sm:text-3xl">{title}</h1>
        {description && (
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-soft sm:text-base">{description}</p>
        )}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

export function Field({ label, htmlFor, hint, error, required, children, className }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      {label && (
        <label htmlFor={htmlFor} className="block text-sm font-semibold text-ink">
          {label}
          {required && <span className="ml-0.5 text-rose-600">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="text-xs text-ink-muted">{hint}</p>}
      {error && <p className="text-xs font-medium text-rose-700">{error}</p>}
    </div>
  );
}

export const inputClasses =
  'w-full rounded-xl border border-line bg-white px-3.5 py-2.5 text-sm text-ink placeholder:text-ink-muted/70 shadow-sm transition focus:border-brand-400 focus:ring-2 focus:ring-brand-100 focus:outline-none disabled:cursor-not-allowed disabled:bg-paper-deep disabled:opacity-70';

export function Input({ className, ...props }) {
  return <input className={cn(inputClasses, className)} {...props} />;
}

export function Textarea({ className, rows = 4, ...props }) {
  return <textarea rows={rows} className={cn(inputClasses, 'leading-relaxed', className)} {...props} />;
}

export function Select({ className, children, ...props }) {
  return (
    <select className={cn(inputClasses, 'pr-8', className)} {...props}>
      {children}
    </select>
  );
}

export function Modal({ open, onClose, title, description, children, footer, size = 'md' }) {
  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key === 'Escape') onClose?.();
    };
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;
  const sizes = { sm: 'sm:max-w-md', md: 'sm:max-w-lg', lg: 'sm:max-w-2xl', xl: 'sm:max-w-4xl' };
  return (
    <div
      className="fixed inset-0 z-50 flex touch-none overscroll-none items-end justify-center bg-ink/45 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <button
        type="button"
        className="absolute inset-0 cursor-default"
        aria-label="Close dialog"
        onClick={onClose}
        tabIndex={-1}
      />
      <div
        className={cn(
          'relative flex max-h-[92dvh] w-full flex-col touch-auto rounded-t-3xl bg-white shadow-lift animate-pop sm:rounded-3xl',
          sizes[size] || sizes.md,
        )}
      >
        <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line px-5 py-4 sm:px-6">
          <div>
            <h2 className="text-lg font-bold text-ink">{title}</h2>
            {description && <p className="mt-0.5 text-sm text-ink-soft">{description}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-ink-muted hover:bg-paper-deep hover:text-ink"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
        <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-5 [-webkit-overflow-scrolling:touch] sm:px-6">
          {children}
        </div>
        {footer && (
          <div className="flex flex-wrap justify-end gap-2 border-t border-line px-5 py-4 sm:px-6">{footer}</div>
        )}
      </div>
    </div>
  );
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  tone = 'danger',
  loading = false,
  onConfirm,
  onClose,
}) {
  return (
    <Modal
      open={open}
      onClose={loading ? undefined : onClose}
      title={title}
      size="sm"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={loading}>
            {cancelLabel}
          </Button>
          <Button variant={tone} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      <p className="text-sm leading-relaxed text-ink-soft">{message}</p>
    </Modal>
  );
}

export function Toast({ message, tone = 'success', onClose }) {
  if (!message) return null;
  const icons = { success: CheckCircle2, error: AlertCircle, info: AlertCircle };
  const Icon = icons[tone] || CheckCircle2;
  const tones = {
    success: 'border-mint-200 bg-white text-mint-800',
    error: 'border-rose-200 bg-white text-rose-800',
    info: 'border-brand-100 bg-white text-brand-800',
  };
  return (
    <div
      className="fixed inset-x-3 bottom-24 z-[60] flex justify-center sm:inset-x-auto sm:right-6 sm:bottom-6"
      role="status"
    >
      <div
        className={cn(
          'flex max-w-md items-center gap-2.5 rounded-2xl border px-4 py-3 text-sm font-medium shadow-lift',
          tones[tone],
        )}
      >
        <Icon size={18} aria-hidden="true" />
        <span className="flex-1">{message}</span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="rounded p-0.5 opacity-70 hover:opacity-100"
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        )}
      </div>
    </div>
  );
}
