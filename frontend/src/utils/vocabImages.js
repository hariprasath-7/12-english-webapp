/**
 * Unified "Textbook Picture-Dictionary" cartoon illustrations for Padikkalam 12.
 * All 24 images share one cohesive style: bright flat children's-book art, pure white
 * background, zero text inside images, paired with a crisp EN + Tamil Picture Clue.
 *
 * Covers ALL 23 Unit 1 Synonyms + ALL 5 Set 1 Antonyms (4 overlap + unmatched).
 */

export const VOCAB_CARTOONS = {
  artless: {
    src: '/vocab-images/artless.webp',
    clue: 'Innocent child with an honest smile',
    clueTa: 'கள்ளமில்லாத நேர்மையான சிரிப்பு',
  },
  brisk: {
    src: '/vocab-images/brisk.webp',
    clue: 'Quick, energetic walking in the park',
    clueTa: 'சுறுசுறுப்பான வேகமான நடை',
  },
  cautious: {
    src: '/vocab-images/cautious.webp',
    clue: 'Look both ways before crossing',
    clueTa: 'சாலையைக் கடக்கும் முன் கவனமாகப் பார்',
  },
  chatter: {
    src: '/vocab-images/chatter.webp',
    clue: 'Birds chirping quick sounds together',
    clueTa: 'பறவைகளின் வேகமான கீச்சிடும் ஒலி',
  },
  civilization: {
    src: '/vocab-images/civilization.webp',
    clue: 'Advanced city with temple, school & park',
    clueTa: 'முன்னேறிய நாகரிக நகரம்',
  },
  demeanour: {
    src: '/vocab-images/demeanour.webp',
    clue: 'Calm, polite posture & warm smile',
    clueTa: 'அமைதியான தோற்றமும் நன்னடத்தையும்',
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
  eager: {
    src: '/vocab-images/eager.webp',
    clue: 'Raising hand excitedly in class',
    clueTa: 'ஆர்வத்துடன் கையை உயர்த்துவது',
  },
  emigrate: {
    src: '/vocab-images/emigrate.webp',
    clue: 'Flying away to live abroad',
    clueTa: 'வேறொரு நாட்டிற்கு வாழச் செல்வது',
  },
  engaging: {
    src: '/vocab-images/engaging.webp',
    clue: 'Absorbed in a fun glowing storybook',
    clueTa: 'கவனத்தை ஈர்க்கும் சுவாரஸ்யமான புத்தகம்',
  },
  hawk: {
    src: '/vocab-images/hawk.webp',
    clue: 'Vendor calling out to sell fruit',
    clueTa: 'தெருவில் உரக்கக் கூவி விற்பது',
  },
  humble: {
    src: '/vocab-images/humble.webp',
    clue: 'Politely helping a friend with books',
    clueTa: 'பணிவுடன் மற்றவர்களுக்கு உதவுவது',
  },
  intrude: {
    src: '/vocab-images/intrude.webp',
    clue: 'Peeking into a room uninvited',
    clueTa: 'அனுமதியின்றி உள்ளே நுழைவது',
  },
  nobility: {
    src: '/vocab-images/nobility.webp',
    clue: 'Helping an elder cross safely',
    clueTa: 'உயர்ந்த குணமும் பெருந்தன்மையும்',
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
  unmatched: {
    src: '/vocab-images/unmatched.webp',
    clue: 'Champion trophy on the #1 podium',
    clueTa: 'ஒப்பற்ற, யாராலும் வெல்ல முடியாத சிறப்பு',
  },
  vestibule: {
    src: '/vocab-images/vestibule.webp',
    clue: 'Bright entrance lobby & front door',
    clueTa: 'வீட்டின் நுழைவாயில் கூடம் (lobby)',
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
