import { useEffect, useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { getVocabImage } from '../utils/vocabImages';

/**
 * Clean, rounded real-photo / illustration card for flashcards.
 * Clicking/tapping the photo opens a larger preview modal without flipping the card.
 */
export default function VocabImageCard({ word, caption }) {
  const src = getVocabImage(word);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return () => {};
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!src) return null;

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpen(true);
        }}
        className="group relative mx-auto mb-4 block h-36 w-36 overflow-hidden rounded-3xl border border-line bg-paper p-1 shadow-soft transition hover:border-brand-300 sm:h-44 sm:w-44"
        aria-label={`Enlarge picture for ${word}`}
        title="Tap to enlarge picture"
      >
        <img src={src} alt={`${word} picture`} className="h-full w-full rounded-[20px] object-cover" loading="eager" />
        <span className="absolute right-2 bottom-2 flex h-6 w-6 items-center justify-center rounded-full bg-ink/70 text-white opacity-90 transition group-hover:bg-brand-600">
          <Maximize2 size={12} aria-hidden="true" />
        </span>
      </button>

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
            className="relative w-full max-w-sm overflow-hidden rounded-3xl bg-white p-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="absolute top-4 right-4 z-10 flex h-8 w-8 items-center justify-center rounded-full bg-ink/75 text-white hover:bg-ink"
              aria-label="Close picture"
            >
              <X size={16} />
            </button>
            <img src={src} alt={`${word} enlarged`} className="aspect-square w-full rounded-2xl object-cover" />
            <div className="px-1 pt-2.5 text-center">
              <p className="text-base font-extrabold text-ink">{word}</p>
              {caption && <p className="mt-0.5 text-xs font-medium text-ink-soft">{caption}</p>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
