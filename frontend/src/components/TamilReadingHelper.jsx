import { useEffect, useState } from 'react';
import { Languages, Lightbulb, Square, Volume2, X } from 'lucide-react';

import { lookupTamilWord } from '../data/tamilWordGlossary';
import { speakTamil, speakText, stopSpeaking, subscribeAudioState } from '../utils/tts';
import { cn } from '../utils/cn';

const enDictCache = new Map(); // word -> { def, pos } | null

async function fetchEnglishDefinition(word) {
  const key = String(word || '').toLowerCase();
  if (!key || key.length < 2) return null;
  if (enDictCache.has(key)) return enDictCache.get(key);
  try {
    const res = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(key)}`);
    if (!res.ok) {
      enDictCache.set(key, null);
      return null;
    }
    const data = await res.json();
    const firstMeaning = data?.[0]?.meanings?.[0];
    const def = firstMeaning?.definitions?.[0]?.definition || '';
    const pos = firstMeaning?.partOfSpeech || '';
    const out = def ? { def, pos } : null;
    enDictCache.set(key, out);
    return out;
  } catch {
    return null;
  }
}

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
 * Interactive word-level helper (Issues #18 & #22):
 *  - When `enabled` is true: glossary words display inline Tamil pronunciation tags.
 *  - When `hoverMode` is true: hovering ANY word reveals a subtle highlight & floating cue;
 *    clicking ANY word opens a popup with EN speaker (+ Stop), Tamil pronunciation & meaning
 *    (local pure-Tamil glossary), AND free English dictionary definition fallback for unlisted words.
 */
export function InteractiveTamilText({
  text,
  enabled = false,
  hoverMode = false,
  underlinedText = null,
  speed,
  voiceName,
  className,
}) {
  const [selected, setSelected] = useState(null); // { word, ta?, pron? }
  const [enLookup, setEnLookup] = useState(null); // { loading, def, pos }
  const [audioState, setAudioState] = useState({ status: 'idle', text: '' });

  useEffect(() => subscribeAudioState(setAudioState), []);

  useEffect(() => {
    if (!selected?.word) {
      return undefined;
    }
    let cancelled = false;
    fetchEnglishDefinition(selected.word).then((res) => {
      if (!cancelled) setEnLookup({ loading: false, def: res?.def || '', pos: res?.pos || '' });
    });
    return () => {
      cancelled = true;
    };
  }, [selected?.word]);

  if (!text) return null;
  if (!enabled && !hoverMode) {
    return <span className={className}>{text}</span>;
  }

  const handleOpenWord = (rawTok) => {
    const cleanWord = String(rawTok || '')
      .replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, '');
    if (!cleanWord) return;
    const entry = lookupTamilWord(cleanWord);
    setEnLookup({ loading: true, def: '', pos: '' });
    setSelected({ word: entry?.word || cleanWord.toLowerCase(), ta: entry?.ta || '', pron: entry?.pron || '' });
  };

  const renderChunk = (chunk, isUnderlined, keyPrefix) => {
    const tokens = String(chunk).split(/(\s+)/);
    return tokens.map((tok, idx) => {
      if (/^\s+$/.test(tok)) return tok;
      const entry = lookupTamilWord(tok);
      const hasLetters = /[A-Za-z]{2,}/.test(tok);

      if (!hasLetters) return <span key={`${keyPrefix}-${idx}`}>{tok}</span>;

      const wrapClass = isUnderlined
        ? 'font-extrabold text-brand-800 underline decoration-brand-500 decoration-2 underline-offset-4'
        : '';

      if (enabled && entry) {
        return (
          <button
            key={`${keyPrefix}-${entry.word}-${idx}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenWord(tok);
            }}
            className={cn(
              'mx-0.5 inline-flex flex-wrap items-baseline gap-1 rounded-md border-b-2 border-dotted border-sun-500 bg-sun-50/70 px-1 text-left transition hover:bg-sun-100',
              wrapClass,
            )}
            title="Click to listen & see Tamil meaning"
          >
            <span>{tok}</span>
            <span className="text-[11px] font-bold text-brand-700">({entry.pron})</span>
          </button>
        );
      }

      if (hoverMode) {
        return (
          <button
            key={`${keyPrefix}-${idx}`}
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleOpenWord(tok);
            }}
            className={cn(
              'inline rounded px-0.5 text-left transition hover:bg-sun-100 hover:text-brand-800 hover:underline hover:decoration-sun-500 hover:decoration-dotted hover:underline-offset-4 focus:bg-sun-100 focus:outline-none',
              wrapClass,
            )}
            title="Click for pronunciation & meaning"
          >
            {tok}
          </button>
        );
      }

      return (
        <span key={`${keyPrefix}-${idx}`} className={wrapClass}>
          {tok}
        </span>
      );
    });
  };

  let body;
  if (underlinedText && String(text).includes(underlinedText)) {
    const idx = String(text).indexOf(underlinedText);
    body = (
      <>
        {renderChunk(String(text).slice(0, idx), false, 'pre')}
        {renderChunk(underlinedText, true, 'u')}
        {renderChunk(String(text).slice(idx + underlinedText.length), false, 'post')}
      </>
    );
  } else {
    body = renderChunk(text, false, 'all');
  }

  const isSpeakingSelected =
    selected && audioState.status !== 'idle' && (audioState.text === selected.word || audioState.text === selected.ta);

  return (
    <>
      <span className={className}>{body}</span>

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
              {selected.pron && <p className="text-xs font-bold text-brand-700">உச்சரிப்பு: {selected.pron}</p>}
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

          {selected.ta && (
            <p className="mt-2 rounded-xl bg-sun-50 px-3 py-2 text-sm font-bold text-ink">{selected.ta}</p>
          )}

          {enLookup?.loading ? (
            <p className="mt-2 text-xs font-medium text-ink-muted">Loading English meaning…</p>
          ) : enLookup?.def ? (
            <p className="mt-2 rounded-xl bg-brand-50/70 px-3 py-2 text-xs font-semibold text-ink-soft">
              {enLookup.pos && <span className="mr-1 font-extrabold text-brand-700">({enLookup.pos})</span>}
              {enLookup.def}
            </p>
          ) : !selected.ta ? (
            <p className="mt-2 text-xs font-medium text-ink-muted">Tap Listen EN to hear how this word is pronounced.</p>
          ) : null}

          <div className="mt-3 flex gap-2">
            {isSpeakingSelected ? (
              <button
                type="button"
                onClick={() => stopSpeaking()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-1.5 text-xs font-extrabold text-white hover:bg-rose-700"
              >
                <Square size={12} className="fill-current" aria-hidden="true" /> Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => speakText(selected.word, { speed, voiceName })}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-line bg-paper py-1.5 text-xs font-extrabold text-ink hover:bg-brand-50"
              >
                <Volume2 size={14} aria-hidden="true" /> Listen EN
              </button>
            )}
            {selected.ta && (
              <button
                type="button"
                onClick={() => speakTamil(selected.ta, { speed })}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-sun-400 py-1.5 text-xs font-extrabold text-ink hover:bg-sun-300"
              >
                <Volume2 size={14} aria-hidden="true" /> தமிழ்
              </button>
            )}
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
