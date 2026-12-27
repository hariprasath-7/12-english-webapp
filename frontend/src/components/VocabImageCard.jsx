import { useEffect, useState } from 'react';
import { Eye, Maximize2, X } from 'lucide-react';
import { getVocabCartoon } from '../utils/vocabImages';

/**
 * Unified "Textbook Picture-Dictionary" card for vocabulary flashcards.
 * - Shows crisp cartoon illustration (`object-contain`, white bg) + EN & Tamil Picture Clue.
 * - For words awaiting their cartoon batch, shows a clean EN + Tamil Visual Memory Clue pill
 *   so every single card across Units 1–6 Synonyms & Sets 1–12 Antonyms has a clear hint!
 * - Tapping the picture opens a larger preview modal without flipping the flashcard.
 */
export default function VocabImageCard({ word, caption, size = 'md' }) {
  const entry = getVocabCartoon(word);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return () => {};
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!entry) return null;

  const isSmall = size === 'sm';

  // Clue-only compact memory card for words awaiting their cartoon illustration
  if (!entry.src) {
    if (!entry.clue && !entry.clueTa) return null;
    return (
      <div
        className={
          isSmall
            ? 'mx-auto mb-3 inline-flex max-w-sm items-start gap-2 rounded-xl bg-sun-50/90 px-3 py-1.5 text-left ring-1 ring-sun-200/80'
            : 'mx-auto mb-4 inline-flex max-w-sm items-start gap-2.5 rounded-2xl border border-sun-200 bg-sun-50/80 px-3.5 py-2 text-left'
        }
      >
        <Eye size={isSmall ? 13 : 15} className="mt-0.5 shrink-0 text-sun-700" aria-hidden="true" />
        <div className="min-w-0">
          {entry.clue && <p className="text-[11px] font-bold text-sun-900 sm:text-xs">{entry.clue}</p>}
          {entry.clueTa && <p className="font-tamil text-[11px] font-semibold text-ink-soft">{entry.clueTa}</p>}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className={isSmall ? 'mb-3 flex flex-col items-center' : 'mb-4 flex flex-col items-center'}>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(true);
          }}
          className={
            isSmall
              ? 'group relative block h-28 w-28 overflow-hidden rounded-2xl border border-brand-100 bg-white p-1.5 shadow-soft transition hover:border-brand-300 sm:h-32 sm:w-32'
              : 'group relative block h-40 w-40 overflow-hidden rounded-3xl border border-brand-100 bg-white p-2 shadow-soft transition hover:border-brand-300 sm:h-48 sm:w-48'
          }
          aria-label={`Enlarge picture for ${word}`}
          title="Tap to enlarge picture"
        >
          <img
            src={entry.src}
            alt={`${word} cartoon picture`}
            className="h-full w-full rounded-xl object-contain"
            loading="eager"
          />
          <span className="absolute right-1.5 bottom-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-ink/70 text-white opacity-90 transition group-hover:bg-brand-600">
            <Maximize2 size={10} aria-hidden="true" />
          </span>
        </button>

        {!isSmall && (entry.clue || entry.clueTa) && (
          <div className="mt-2 max-w-xs rounded-xl bg-sun-50/90 px-3 py-1 text-center ring-1 ring-sun-200/80">
            <p className="text-[11px] font-bold text-sun-900">{entry.clue}</p>
            {entry.clueTa && <p className="font-tamil text-[11px] font-semibold text-ink-soft">{entry.clueTa}</p>}
          </div>
        )}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink/75 p-4 backdrop-blur-xs"
          onClick={(e) => {
            e.stopPropagation();
            setOpen(false);
          }}
          role="dialog"
          aria-modal="true"
          aria-label={`Picture for ${word}`}
        >
          <div
            className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-white p-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-3 right-3 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-ink/75 text-white hover:bg-ink"
              aria-label="Close picture"
            >
              <X size={16} />
            </button>
            <img
              src={entry.src}
              alt={`${word} enlarged`}
              className="aspect-square w-full rounded-2xl bg-white object-contain"
            />
            <div className="px-1 pt-2.5 text-center">
              <p className="text-base font-extrabold text-ink">{word}</p>
              {entry.clue && <p className="mt-0.5 text-xs font-bold text-sun-800">{entry.clue}</p>}
              {entry.clueTa && <p className="font-tamil text-xs text-ink-soft">{entry.clueTa}</p>}
              {caption && <p className="mt-1 text-[11px] font-medium text-ink-muted">{caption}</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
