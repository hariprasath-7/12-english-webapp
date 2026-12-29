import { useState } from 'react';
import { ChevronDown, ChevronUp, Sparkles, Volume2 } from 'lucide-react';

import { Card } from './ui';
import { COMPOUND_DEMOS, POS_BY_KEY, PARTS_OF_SPEECH } from '../data/partsOfSpeech';
import { speakSequence, speakText } from '../utils/tts';
import { cn } from '../utils/cn';

/**
 * Color-coded visual split pill row for any compound word (e.g. [bus · Noun] + [stop · Verb]).
 */
export function CompoundColorSplit({ parts, speed, voiceName, compact = false }) {
  if (!parts || parts.length < 2) return null;
  return (
    <div className={cn('flex flex-wrap items-center justify-center gap-1.5', compact && 'justify-start gap-1')}>
      {parts.map((part, idx) => {
        const style = POS_BY_KEY[part.role] || POS_BY_KEY.noun;
        return (
          <div key={`${part.text}-${idx}`} className="inline-flex items-center gap-1.5">
            {idx > 0 && <span className="text-sm font-extrabold text-ink-muted">+</span>}
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                speakSequence(
                  [
                    { text: part.text, lang: 'en' },
                    { text: part.roleLabel, lang: 'en' },
                  ],
                  { speed, voiceName },
                );
              }}
              className={cn(
                'inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 ring-1 transition hover:brightness-95',
                style.chip,
                compact && 'px-2 py-0.5 text-[11px]',
              )}
            >
              <span className={cn('font-extrabold', compact ? 'text-[11px]' : 'text-sm')}>{part.text}</span>
              <span
                className={cn(
                  'rounded-md px-1.5 py-0.5 text-[10px] font-extrabold leading-none',
                  style.badge,
                )}
              >
                {part.roleLabel}
              </span>
            </button>
          </div>
        );
      })}
    </div>
  );
}

/**
 * Visual Parts of Speech cheat sheet shown at the top of Compound Words.
 * Helps beginners instantly understand Noun / Verb / Gerund / Adjective / Adverb / Preposition.
 */
export default function PartsOfSpeechSheet({ speed, voiceName }) {
  const [open, setOpen] = useState(true);
  const [demoIdx, setDemoIdx] = useState(0);
  const demo = COMPOUND_DEMOS[demoIdx];

  return (
    <Card className="overflow-hidden border-brand-200 bg-white p-0">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 bg-brand-50/70 px-4 py-3 text-left transition hover:bg-brand-50 sm:px-5"
      >
        <div className="flex items-center gap-2.5">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-brand-600 text-white">
            <Sparkles size={16} aria-hidden="true" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink">Learn First: Parts of Speech (6 Visual Cards)</p>
            <p className="font-tamil text-[11px] font-semibold text-ink-soft">
              முதலில் இந்த 6 வண்ண அட்டைகளைப் பார்த்தால் கூட்டுச்சொற்கள் மிக எளிதாகப் புரியும்.
            </p>
          </div>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-xs font-extrabold text-brand-700 ring-1 ring-brand-200">
          {open ? 'Hide' : 'Show'}
          {open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </span>
      </button>

      {open && (
        <div className="space-y-4 p-4 sm:p-5">
          {/* 6 Visual Cartoon Cards */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {PARTS_OF_SPEECH.map((pos) => (
              <div
                key={pos.key}
                className={cn('flex flex-col overflow-hidden rounded-2xl border p-2.5', pos.bg, pos.border)}
              >
                <div className="aspect-square w-full overflow-hidden rounded-xl bg-white/80">
                  <img
                    src={pos.image}
                    alt={`${pos.label} illustration`}
                    className="h-full w-full object-cover"
                    loading="lazy"
                  />
                </div>
                <div className="mt-2 flex items-center justify-between gap-1">
                  <span className={cn('rounded-md px-1.5 py-0.5 text-[10px] font-extrabold', pos.badge)}>
                    {pos.label}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      speakSequence(
                        [
                          { text: pos.label, lang: 'en' },
                          { text: pos.shortEn, lang: 'en' },
                        ],
                        { speed, voiceName },
                      )
                    }
                    className="rounded-lg bg-white/90 p-1 text-ink-soft ring-1 ring-line hover:text-brand-700"
                    aria-label={`Listen ${pos.label}`}
                  >
                    <Volume2 size={12} aria-hidden="true" />
                  </button>
                </div>
                <p className={cn('font-tamil mt-1 text-xs font-extrabold', pos.text)}>{pos.taName}</p>
                <p className="mt-0.5 text-[11px] font-semibold leading-snug text-ink">{pos.shortEn}</p>
                <div className="mt-1 flex items-start justify-between gap-1">
                  <p className="font-tamil text-[10px] font-medium leading-snug text-ink-soft">{pos.shortTa}</p>
                  <button
                    type="button"
                    onClick={() =>
                      speakSequence(
                        [
                          { text: pos.taName, lang: 'ta' },
                          { text: pos.shortTa, lang: 'ta' },
                        ],
                        { speed },
                      )
                    }
                    className="shrink-0 rounded bg-white/80 px-1 py-0.5 text-[10px] font-bold text-sun-800 ring-1 ring-sun-200"
                    aria-label={`Listen Tamil ${pos.label}`}
                  >
                    த
                  </button>
                </div>
                <div className="mt-2 flex flex-wrap gap-1 pt-1">
                  {pos.examples.map((ex) => (
                    <button
                      key={ex}
                      type="button"
                      onClick={() => speakText(ex, { speed, voiceName })}
                      className="rounded-md bg-white/90 px-1.5 py-0.5 text-[10px] font-bold text-ink ring-1 ring-black/5 hover:bg-white"
                    >
                      {ex}
                    </button>
                  ))}
                </div>
              </div>
            ))}
          </div>

          {/* Interactive Quick Split Demo */}
          <div className="flex flex-col gap-3 rounded-2xl border border-dashed border-brand-200 bg-paper/70 p-3.5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1.5">
              <p className="text-[11px] font-extrabold tracking-wider text-brand-700 uppercase">
                Quick Split Demo — Tap a color word to hear it!
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <CompoundColorSplit parts={[demo.left, demo.right]} speed={speed} voiceName={voiceName} />
                <span className="text-sm font-extrabold text-ink-muted">=</span>
                <button
                  type="button"
                  onClick={() => speakText(demo.word, { speed, voiceName })}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-ink px-3 py-1 text-sm font-extrabold text-white"
                >
                  {demo.word} <Volume2 size={13} aria-hidden="true" />
                </button>
              </div>
              <p className="font-tamil text-xs font-semibold text-ink-soft">{demo.ta}</p>
            </div>
            <div className="flex shrink-0 flex-wrap gap-1.5">
              {COMPOUND_DEMOS.map((d, idx) => (
                <button
                  key={d.word}
                  type="button"
                  onClick={() => setDemoIdx(idx)}
                  className={cn(
                    'rounded-xl px-2.5 py-1.5 text-xs font-extrabold transition',
                    idx === demoIdx ? 'bg-brand-600 text-white' : 'bg-white text-ink-soft ring-1 ring-line hover:bg-brand-50',
                  )}
                >
                  {d.word}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}
