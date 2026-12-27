/**
 * Kid-friendly cartoon memory illustrations for Padikkalam 12 vocabulary words.
 * Optimized 400x400 WebP files in frontend/public/vocab-images/.
 */

const VOCAB_IMAGE_SLUGS = new Set([
  'cautious',
  'deserted',
  'disapprove',
  'emigrate',
  'persuade',
  'resistance',
  'rubble',
  'scarce',
  'shrug',
  'slackened',
  'tunic',
  'vexation',
]);

export function getVocabImage(word) {
  if (!word) return null;
  const key = String(word).trim().toLowerCase();
  if (!VOCAB_IMAGE_SLUGS.has(key)) return null;
  return `/vocab-images/${key}.webp`;
}
