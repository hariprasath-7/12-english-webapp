/**
 * Parts of Speech reference data (pure Tamil explanations — 0 English letters)
 * and shared color styles for BOTH the 6 visual flashcards AND compound word splits.
 */

export const PARTS_OF_SPEECH = [
  {
    key: 'noun',
    label: 'Noun',
    taName: 'பெயர்ச்சொல்',
    shortEn: 'Person, Place, or Thing',
    shortTa: 'மனிதன், இடம், பொருள் அல்லது உயிரினத்தின் பெயர்.',
    examples: ['bus', 'school', 'book'],
    image: '/images/pos/noun.jpg',
    bg: 'bg-blue-50',
    border: 'border-blue-200',
    badge: 'bg-blue-600 text-white',
    chip: 'bg-blue-100 text-blue-900 ring-blue-300',
    text: 'text-blue-800',
  },
  {
    key: 'verb',
    label: 'Verb',
    taName: 'வினைச்சொல்',
    shortEn: 'Action Word',
    shortTa: 'செய்யப்படும் செயல் அல்லது நிகழ்வைக் காட்டும் சொல்.',
    examples: ['stop', 'run', 'fly'],
    image: '/images/pos/verb.jpg',
    bg: 'bg-emerald-50',
    border: 'border-emerald-200',
    badge: 'bg-emerald-600 text-white',
    chip: 'bg-emerald-100 text-emerald-900 ring-emerald-300',
    text: 'text-emerald-800',
  },
  {
    key: 'gerund',
    label: 'Gerund (-ing)',
    taName: 'தொழிற்பெயர்',
    shortEn: 'Action word ending in -ing used as a thing',
    shortTa: 'இறுதியில் செயல் ஒலி சேர்ந்து ஒரு பொருளின் பெயராக வரும் சொல்.',
    examples: ['washing', 'driving', 'swimming'],
    image: '/images/pos/gerund.jpg',
    bg: 'bg-violet-50',
    border: 'border-violet-200',
    badge: 'bg-violet-600 text-white',
    chip: 'bg-violet-100 text-violet-900 ring-violet-300',
    text: 'text-violet-800',
  },
  {
    key: 'adjective',
    label: 'Adjective',
    taName: 'பெயரடை',
    shortEn: 'Describes a Noun (color, size, quality)',
    shortTa: 'ஒரு பொருளின் நிறம், அளவு அல்லது தன்மையை விளக்கும் சொல்.',
    examples: ['soft', 'red', 'famous'],
    image: '/images/pos/adjective.jpg',
    bg: 'bg-amber-50',
    border: 'border-amber-200',
    badge: 'bg-amber-500 text-white',
    chip: 'bg-amber-100 text-amber-900 ring-amber-300',
    text: 'text-amber-800',
  },
  {
    key: 'adverb',
    label: 'Adverb',
    taName: 'வினையடை',
    shortEn: 'How, When, or Where an action happens',
    shortTa: 'செயல் எப்படி, எப்போது, எங்கே நடக்கிறது என்பதைக் கூறும் சொல்.',
    examples: ['fast', 'over', 'loudly'],
    image: '/images/pos/adverb.jpg',
    bg: 'bg-pink-50',
    border: 'border-pink-200',
    badge: 'bg-pink-600 text-white',
    chip: 'bg-pink-100 text-pink-900 ring-pink-300',
    text: 'text-pink-800',
  },
  {
    key: 'preposition',
    label: 'Preposition',
    taName: 'முன்இடைச்சொல்',
    shortEn: 'Shows Position or Direction',
    shortTa: 'இடம், நிலை அல்லது திசையைக் காட்டும் சிறிய சொல்.',
    examples: ['in', 'out', 'under'],
    image: '/images/pos/preposition.jpg',
    bg: 'bg-teal-50',
    border: 'border-teal-200',
    badge: 'bg-teal-600 text-white',
    chip: 'bg-teal-100 text-teal-900 ring-teal-300',
    text: 'text-teal-800',
  },
];

export const POS_BY_KEY = Object.fromEntries(PARTS_OF_SPEECH.map((p) => [p.key, p]));

export const COMPOUND_DEMOS = [
  {
    word: 'bus stop',
    left: { text: 'bus', role: 'noun', roleLabel: 'Noun' },
    right: { text: 'stop', role: 'verb', roleLabel: 'Verb' },
    ta: 'பேருந்து நிற்கும் இடம்.',
  },
  {
    word: 'washing machine',
    left: { text: 'washing', role: 'gerund', roleLabel: 'Gerund' },
    right: { text: 'machine', role: 'noun', roleLabel: 'Noun' },
    ta: 'துணி துவைக்கும் இயந்திரம்.',
  },
  {
    word: 'world famous',
    left: { text: 'world', role: 'noun', roleLabel: 'Noun' },
    right: { text: 'famous', role: 'adjective', roleLabel: 'Adjective' },
    ta: 'உலகப் புகழ் பெற்ற.',
  },
];

export function matchPosKey(rawRole = '') {
  const r = String(rawRole).toLowerCase();
  if (r.includes('gerund')) return 'gerund';
  if (r.includes('preposition') || r === 'prep') return 'preposition';
  if (r.includes('adjective') || r === 'adj') return 'adjective';
  if (r.includes('adverb') || r === 'adv') return 'adverb';
  if (r.includes('verb')) return 'verb';
  if (r.includes('noun')) return 'noun';
  return 'noun';
}

export function getPosStyle(rawRole = '') {
  return POS_BY_KEY[matchPosKey(rawRole)] || POS_BY_KEY.noun;
}

/**
 * Parse compound hint strings like:
 *   "tooth (Noun) + ache (Verb)"
 *   "bus (Noun) + stop (Verb)"
 * into [{ text, role, roleLabel }, { text, role, roleLabel }]
 */
export function parseCompoundParts(hint = '') {
  if (!hint || typeof hint !== 'string' || !hint.includes('+')) return [];
  const rawParts = hint.split('+').map((s) => s.trim()).filter(Boolean);
  if (rawParts.length < 2) return [];
  const parsed = rawParts.map((part) => {
    const m = part.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
    if (!m) return null;
    const text = m[1].trim();
    const roleLabel = m[2].trim();
    return { text, role: matchPosKey(roleLabel), roleLabel };
  });
  return parsed.every(Boolean) ? parsed : [];
}
