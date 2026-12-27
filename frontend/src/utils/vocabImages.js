/**
 * Unified "Textbook Picture-Dictionary" cartoon illustrations for Padikkalam 12.
 * All images share one cohesive style: bright flat children's-book art, pure white
 * background, zero text inside images, paired with a crisp EN + Tamil Picture Clue.
 *
 * Remaining words without a cartoon yet cleanly hide the picture slot until the next
 * illustration batch is generated (no mismatched Wikipedia/stock photos).
 */

export const VOCAB_CARTOONS = {
  cautious: {
    src: '/vocab-images/cautious.webp',
    clue: 'Look both ways before crossing',
    clueTa: 'சாலையைக் கடக்கும் முன் கவனமாகப் பார்',
  },
  deserted: {
    src: '/vocab-images/deserted.webp',
    clue: 'Empty street with nobody around',
    clueTa: 'யாருமே இல்லாத காலியான தெரு',
  },
  disapprove: {
    src: '/vocab-images/disapprove.webp',
    clue: 'Shaking head and thumbs down = No',
    clueTa: 'தலையசைத்து மறுப்பது = சம்மதம் இல்லை',
  },
  emigrate: {
    src: '/vocab-images/emigrate.webp',
    clue: 'Flying away to live abroad',
    clueTa: 'வேறொரு நாட்டிற்கு வாழச் செல்வது',
  },
  persuade: {
    src: '/vocab-images/persuade.webp',
    clue: 'Cheering a shy friend to join',
    clueTa: 'தயங்கும் நண்பரை உற்சாகப்படுத்துவது',
  },
  resistance: {
    src: '/vocab-images/resistance.webp',
    clue: 'Shield pushing back strong wind',
    clueTa: 'காற்றை எதிர்த்துத் தடுக்கும் கேடயம்',
  },
  rubble: {
    src: '/vocab-images/rubble.webp',
    clue: 'Pile of broken bricks & stones',
    clueTa: 'உடைந்த செங்கல் மற்றும் கற்குவியல்',
  },
  scarce: {
    src: '/vocab-images/scarce.webp',
    clue: 'One tiny rare drop of water',
    clueTa: 'மிக அரிதாகக் கிடைக்கும் ஒரே ஒரு துளி',
  },
  shrug: {
    src: '/vocab-images/shrug.webp',
    clue: "Raising shoulders = 'I don't know'",
    clueTa: 'தோளை உயர்த்துவது = தெரியாது',
  },
  slackened: {
    src: '/vocab-images/slackened.webp',
    clue: 'Speed meter slowing down',
    clueTa: 'வேகம் குறைந்து மெதுவாகுதல்',
  },
  tunic: {
    src: '/vocab-images/tunic.webp',
    clue: 'Loose outer garment on a hanger',
    clueTa: 'தளர்வான மேலாடை (உடை)',
  },
  vexation: {
    src: '/vocab-images/vexation.webp',
    clue: 'Spilled juice = annoyed feeling',
    clueTa: 'ஜூஸ் கொட்டியதால் வரும் எரிச்சல்',
  },
};

export function getVocabSlug(word) {
  return String(word || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function getVocabImage(word) {
  if (!word) return null;
  const entry = VOCAB_CARTOONS[getVocabSlug(word)];
  return entry ? entry.src : null;
}

export function getVocabCartoon(word) {
  if (!word) return null;
  return VOCAB_CARTOONS[getVocabSlug(word)] || null;
}
