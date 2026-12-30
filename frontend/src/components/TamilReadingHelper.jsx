import { useState } from 'react';
import { Languages, Lightbulb, Volume2, X } from 'lucide-react';

import { lookupTamilWord } from '../data/tamilWordGlossary';
import { speakTamil, speakText } from '../utils/tts';
import { cn } from '../utils/cn';

/** Reusable collapsible 1-line pure-Tamil pre-answer clue pill with Tamil speaker. */
export function TamilClueButton({ clueTa, speed, className }) {
  const [open, setOpen] = useState(false);
  if (!clueTa) return null;
  return (
    <div className={cn('space-y-2', className)}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className={cn(
          'inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-extrabold transition',
          open
            ? 'border-sun-400 bg-sun-100 text-ink'
            : 'border-line bg-paper text-ink-soft hover:border-sun-300 hover:bg-sun-50',
        )}
      >
        <Lightbulb size={14} aria-hidden="true" />
        <span>Tamil Clue</span>
      </button>
      {open && (
        <div className="flex items-start justify-between gap-2 rounded-xl border border-sun-200 bg-sun-50 px-3 py-2 text-xs font-bold text-ink">
          <span>{clueTa}</span>
          <button
            type="button"
            onClick={() => speakTamil(clueTa, { speed })}
            className="inline-flex shrink-0 items-center gap-1 rounded-full border border-sun-300 bg-white px-2.5 py-0.5 text-[11px] font-bold text-ink hover:bg-sun-100"
            aria-label="Listen Tamil clue"
          >
            <Volume2 size={12} aria-hidden="true" /> தமிழ்
          </button>
        </div>
      )}
    </div>
  );
}

/** Gentle additive toggle pill: "Read in Tamil" pronunciation & tap-word lookup mode. */
export function ReadInTamilToggle({ enabled, onToggle, className }) {
  return (
    <button
      type="button"
      onClick={() => onToggle(!enabled)}
      aria-pressed={enabled}
      className={cn(
        'inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-xs font-extrabold transition',
        enabled
          ? 'border-sun-400 bg-sun-100 text-ink shadow-xs'
          : 'border-line bg-white text-ink-soft hover:border-sun-300 hover:bg-sun-50',
        className,
      )}
      title="Show Tamil pronunciation tags and tap any word for Tamil meaning"
    >
      <Languages size={14} aria-hidden="true" />
      <span>தமிழ் உதவி: {enabled ? 'On' : 'Off'}</span>
    </button>
  );
}

/**
 * Renders English text where students can tap any glossary word to open a tiny
 * floating Tamil meaning + Tamil pronunciation + EN/TA speaker popup.
 * When `enabled` is true, glossary words also show subtle inline Tamil pronunciation!
 */
export function InteractiveTamilText({ text, enabled = false, speed, voiceName, className }) {
  const [selected, setSelected] = useState(null);

  if (!text) return null;
  if (!enabled) {
    return <span className={className}>{text}</span>;
  }

  const tokens = String(text).split(/(\s+)/);

  return (
    <>
      <span className={className}>
        {tokens.map((tok, idx) => {
          if (/^\s+$/.test(tok)) return tok;
          const entry = lookupTamilWord(tok);
          if (!entry) return <span key={idx}>{tok}</span>;
          return (
            <button
              key={`${entry.word}-${idx}`}
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setSelected(entry);
              }}
              className="mx-0.5 inline-flex flex-wrap items-baseline gap-1 rounded-md border-b-2 border-dotted border-sun-500 bg-sun-50/70 px-1 text-left transition hover:bg-sun-100"
            >
              <span>{tok}</span>
              <span className="text-[11px] font-bold text-brand-700">({entry.pron})</span>
            </button>
          );
        })}
      </span>

      {selected && (
        <div
          className="fixed inset-x-4 bottom-20 z-50 mx-auto max-w-sm rounded-2xl border-2 border-sun-300 bg-white p-4 shadow-2xl md:bottom-6"
          role="dialog"
          aria-modal="false"
          aria-label={`Tamil meaning for ${selected.word}`}
        >
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-base font-extrabold text-ink">{selected.word}</p>
              <p className="text-xs font-bold text-brand-700">உச்சரிப்பு: {selected.pron}</p>
            </div>
            <button
              type="button"
              onClick={() => setSelected(null)}
              className="rounded-lg p-1 text-ink-muted hover:bg-paper"
              aria-label="Close meaning popup"
            >
              <X size={16} aria-hidden="true" />
            </button>
          </div>
          <p className="mt-2 rounded-xl bg-sun-50 px-3 py-2 text-sm font-bold text-ink">{selected.ta}</p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              onClick={() => speakText(selected.word, { speed, voiceName })}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-paper py-1.5 text-xs font-extrabold text-ink hover:bg-brand-50"
            >
              <Volume2 size={14} aria-hidden="true" /> Listen EN
            </button>
            <button
              type="button"
              onClick={() => speakTamil(selected.ta, { speed })}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sun-400 py-1.5 text-xs font-extrabold text-ink hover:bg-sun-300"
            >
              <Volume2 size={14} aria-hidden="true" /> தமிழ்
            </button>
          </div>
        </div>
      )}
    </>
  );
}

/** Lightweight story-scene banner card for any of the 6 Prose Units or 6 Poems. */
export function LessonVisualBanner({ visual, className }) {
  if (!visual) return null;
  return (
    <div
      className={cn(
        'flex flex-col gap-3 overflow-hidden rounded-2xl border border-brand-100 bg-white p-3 shadow-xs sm:flex-row sm:items-center',
        className,
      )}
    >
      {visual.image && (
        <img
          src={visual.image}
          alt={visual.title}
          loading="lazy"
          className="h-36 w-full shrink-0 rounded-xl object-cover sm:h-24 sm:w-24"
          onError={(e) => {
            e.currentTarget.style.display = 'none';
          }}
        />
      )}
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-extrabold text-ink">{visual.title}</p>
          <span className="rounded-full bg-sun-100 px-2 py-0.5 text-[11px] font-bold text-ink">{visual.titleTa}</span>
        </div>
        <p className="text-xs font-semibold leading-relaxed text-ink-soft">{visual.summaryTa}</p>
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5">
          <span className="text-[11px] font-bold text-brand-700">நினைவுக் குறிப்பு: {visual.memoryTipTa}</span>
          <button
            type="button"
            onClick={() => speakTamil(visual.summaryTa)}
            className="inline-flex items-center gap-1 rounded-full border border-sun-300 bg-sun-50 px-2.5 py-0.5 text-[11px] font-bold text-ink hover:bg-sun-100"
          >
            <Volume2 size={12} aria-hidden="true" /> தமிழ்
          </button>
        </div>
      </div>
    </div>
  );
}
