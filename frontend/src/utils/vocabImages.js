/**
 * Kid-friendly cartoon memory illustrations for Padikkalam 12 vocabulary words.
 * Optimized 400x400 WebP files in frontend/public/vocab-images/.
 * Covers ALL 23 Unit 1 Synonyms + ALL 5 Set 1 Antonyms (4 overlap + unmatched).
 */

const VOCAB_IMAGE_SLUGS = new Set([
  'artless',
  'brisk',
  'cautious',
  'chatter',
  'demeanour',
  'deserted',
  'disapprove',
  'eager',
  'emigrate',
  'engaging',
  'hawk',
  'humble',
  'intrude',
  'nobility',
  'persuade',
  'resistance',
  'rubble',
  'scarce',
  'shrug',
  'slackened',
  'tunic',
  'unmatched',
  'vestibule',
  'vexation',
]);

export function getVocabImage(word) {
  if (!word) return null;
  const key = String(word).trim().toLowerCase();
  if (!VOCAB_IMAGE_SLUGS.has(key)) return null;
  return `/vocab-images/${key}.webp`;
}
