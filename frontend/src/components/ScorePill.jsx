import { CheckCircle2, XCircle } from 'lucide-react';
import { cn } from '../utils/cn';

export default function ScorePill({ correct = 0, wrong = 0, showLabels = false, className }) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-2 rounded-full border border-line bg-white px-2.5 py-1 text-xs font-extrabold tabular-nums shadow-[0_1px_2px_rgba(24,28,39,0.04)]',
        className,
      )}
      aria-label={`${correct} correct, ${wrong} wrong`}
    >
      <span className="inline-flex items-center gap-1 text-mint-700">
        <CheckCircle2 size={13} aria-hidden="true" />
        <span>{correct}</span>
        {showLabels && <span className="hidden font-bold sm:inline">Correct</span>}
      </span>
      <span className="h-3 w-px bg-line" aria-hidden="true" />
      <span className="inline-flex items-center gap-1 text-rose-600">
        <XCircle size={13} aria-hidden="true" />
        <span>{wrong}</span>
        {showLabels && <span className="hidden font-bold sm:inline">Wrong</span>}
      </span>
    </div>
  );
}
