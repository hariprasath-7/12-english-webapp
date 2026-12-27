/**
 * Unified "Textbook Picture-Dictionary" cards for ALL 138 unique words in Padikkalam 12
 * (Units 1–6 Synonyms: 109 words, Sets 1–12 Antonyms: 60 pairs).
 *
 * - 25 words currently have custom flat children's-book cartoon WebP illustrations
 *   in frontend/public/vocab-images/ (pure white background, zero text, zero watermarks).
 * - ALL 138 words have a vivid 3–6 word EN + Tamil "Picture Clue" so every flashcard
 *   gives kids an instant visual memory hook even while remaining cartoons are imported
 *   in batches (or via `backend/scripts/import_vocab_images.py`).
 */

export const VOCAB_IMAGE_SLUGS = new Set([
  'artless',
  'brisk',
  'cautious',
  'chatter',
  'civilization',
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

export const VOCAB_CLUES = {
  // --- Unit 1 & Set 1 (24 words, ALL illustrated) ---
  artless: { clue: 'Innocent child with an honest smile', clueTa: 'கள்ளமில்லாத நேர்மையான சிரிப்பு' },
  brisk: { clue: 'Quick, energetic walking in the park', clueTa: 'சுறுசுறுப்பான வேகமான நடை' },
  cautious: { clue: 'Look both ways before crossing', clueTa: 'சாலையைக் கடக்கும் முன் கவனமாகப் பார்' },
  chatter: { clue: 'Birds chirping quick sounds together', clueTa: 'பறவைகளின் வேகமான கீச்சிடும் ஒலி' },
  demeanour: { clue: 'Calm, polite posture & warm smile', clueTa: 'அமைதியான தோற்றமும் நன்னடத்தையும்' },
  deserted: { clue: 'Empty street with nobody around', clueTa: 'யாருமே இல்லாத காலியான தெரு' },
  disapprove: { clue: 'Shaking head and thumbs down = No', clueTa: 'தலையசைத்து மறுப்பது = சம்மதம் இல்லை' },
  eager: { clue: 'Raising hand excitedly in class', clueTa: 'ஆர்வத்துடன் கையை உயர்த்துவது' },
  emigrate: { clue: 'Flying away to live abroad', clueTa: 'வேறொரு நாட்டிற்கு வாழச் செல்வது' },
  engaging: { clue: 'Absorbed in a fun glowing storybook', clueTa: 'கவனத்தை ஈர்க்கும் சுவாரஸ்யமான புத்தகம்' },
  hawk: { clue: 'Vendor calling out to sell fruit', clueTa: 'தெருவில் உரக்கக் கூவி விற்பது' },
  humble: { clue: 'Politely helping a friend with books', clueTa: 'பணிவுடன் மற்றவர்களுக்கு உதவுவது' },
  intrude: { clue: 'Peeking into a room uninvited', clueTa: 'அனுமதியின்றி உள்ளே நுழைவது' },
  nobility: { clue: 'Helping an elder cross safely', clueTa: 'உயர்ந்த குணமும் பெருந்தன்மையும்' },
  persuade: { clue: 'Cheering a shy friend to join', clueTa: 'தயங்கும் நண்பரை உற்சாகப்படுத்துவது' },
  resistance: { clue: 'Shield pushing back strong wind', clueTa: 'காற்றை எதிர்த்துத் தடுக்கும் கேடயம்' },
  rubble: { clue: 'Pile of broken bricks & stones', clueTa: 'உடைந்த செங்கல் மற்றும் கற்குவியல்' },
  scarce: { clue: 'One tiny rare drop of water', clueTa: 'மிக அரிதாகக் கிடைக்கும் ஒரே ஒரு துளி' },
  shrug: { clue: "Raising shoulders = 'I don't know'", clueTa: 'தோளை உயர்த்துவது = தெரியாது' },
  slackened: { clue: 'Speed meter slowing down', clueTa: 'வேகம் குறைந்து மெதுவாகுதல்' },
  tunic: { clue: 'Loose outer garment on a hanger', clueTa: 'தளர்வான மேலாடை (உடை)' },
  unmatched: { clue: 'Champion trophy on the #1 podium', clueTa: 'ஒப்பற்ற, யாராலும் வெல்ல முடியாத சிறப்பு' },
  vestibule: { clue: 'Bright entrance lobby & front door', clueTa: 'வீட்டின் நுழைவாயில் கூடம் (lobby)' },
  vexation: { clue: 'Spilled juice = annoyed feeling', clueTa: 'ஜூஸ் கொட்டியதால் வரும் எரிச்சல்' },

  // --- Unit 2: A Nice Cup of Tea ---
  curious: { clue: 'Kid peeking through a magnifying glass', clueTa: 'பூதக்கண்ணாடியால் ஆர்வத்துடன் பார்ப்பது' },
  controversial: { clue: 'Thumbs up vs thumbs down debate', clueTa: 'இரு பக்கமும் கருத்து மாறுபடும் விவாதம்' },
  virtues: { clue: 'Golden heart: sharing & kindness', clueTa: 'பகிர்ந்து கொள்ளும் நல்ல பண்புகள்' },
  despised: { clue: 'Holding nose near smelly trash', clueTa: 'வெறுத்து ஒதுக்கும் குப்பை' },
  stimulation: { clue: 'Steaming tea giving morning energy', clueTa: 'சுறுசுறுப்பு தரும் சூடான தேநீர்' },
  optimistic: { clue: 'Bright sun over a growing sprout', clueTa: 'நம்பிக்கையுடன் வளரும் இளம் செடி' },
  cauldron: { clue: 'Huge round boiling pot on fire', clueTa: 'தீயில் கொதிக்கும் மிகப் பெரிய பானை' },
  rationing: { clue: 'Measuring one limited scoop of rice', clueTa: 'அளந்து குறைவாகப் பகிர்ந்து கொடுத்தல்' },
  dangling: { clue: 'Monkey hanging & swinging from branch', clueTa: 'கிளையில் தொங்கி ஆடும் குரங்கு' },
  spout: { clue: 'Curved pipe pouring tea from pot', clueTa: 'தேநீர் ஊற்றும் குழாய் முனை' },
  liable: { clue: 'Class monitor responsible for rules', clueTa: 'கடமைக்குப் பொறுப்பான மாணவர்' },
  mysterious: { clue: 'Glowing locked box in misty night', clueTa: 'புரியாத மர்மப் பெட்டி' },
  etiquette: { clue: 'Neat spoon & fork table manners', clueTa: 'உணவு மேசையில் நாகரிகமான பழக்கம்' },
  dispute: { clue: 'Two kids pulling one football apart', clueTa: 'ஒரே பொருளுக்காகச் சண்டையிடுதல்' },
  civilization: { clue: 'Advanced city with temple, school & park', clueTa: 'முன்னேறிய நாகரிக நகரம்' },
  stray: { clue: 'Puppy wandering away from its group', clueTa: 'கூட்டத்திலிருந்து விலகிச் செல்லும் நாய்' },
  wise: { clue: 'Owl with glasses perched on books', clueTa: 'புத்தகத்தில் அமர்ந்த அறிவுள்ள ஆந்தை' },
  harm: { clue: 'Cracked flowerpot & wilted leaf', clueTa: 'சேதமடைந்த உடைந்த பூச்சட்டி' },
  argue: { clue: 'Two friends talking loudly against each other', clueTa: 'கருத்து மாறுபட்டு வாதிடுவது' },
  strong: { clue: 'Athlete lifting heavy barbell with ease', clueTa: 'கனமான எடையை எளிதாகத் தூக்கும் வலிமை' },
  destroy: { clue: 'Bulldozer knocking down an old wall', clueTa: 'பழைய சுவரை முழுதும் இடித்துத் தள்ளுவது' },

  // --- Unit 3: In Celebration of Being Alive ---
  consideration: { clue: 'Sharing lunch kindly with a friend', clueTa: 'மற்றவர் நலம் கருதிப் பகிர்ந்து கொள்ளுதல்' },
  prevalent: { clue: 'Everyone around using smartphones', clueTa: 'எங்கும் பரவலாகக் காணப்படுவது' },
  cripples: { clue: 'Smiling athlete playing in wheelchair', clueTa: 'சக்கர நாற்காலியில் நம்பிக்கையுடன் விளையாடுபவர்' },
  agony: { clue: 'Holding head tightly in strong pain', clueTa: 'தாங்க முடியாத கடும் வலி' },
  perforated: { clue: 'Sheet torn full of tiny holes', clueTa: 'துளைகளால் கிழிந்து சேதமடைந்தது' },
  ennobles: { clue: 'Planting trees to help the village', clueTa: 'நல்ல செயல்கள் நம்மை உயர்த்துவது' },
  'thrash-around': { clue: 'Tossing restlessly in bed with pain', clueTa: 'வலியால் புரண்டு தவிப்பது' },
  sophisticated: { clue: 'Sleek modern high-speed bullet train', clueTa: 'மிக நவீன, முன்னேறிய தொழில்நுட்பம்' },
  solace: { clue: 'Mother giving a warm comforting hug', clueTa: 'சோகத்தின்போது தரும் அன்பான ஆறுதல்' },
  intrepid: { clue: 'Brave climber scaling a tall cliff', clueTa: 'அச்சமில்லாத துணிச்சலான வீரர்' },
  finale: { clue: 'Grand fireworks closing the show', clueTa: 'நிகழ்ச்சியின் இறுதி வண்ணமயமான காட்சி' },
  disfigured: { clue: 'Cracked, damaged clay vase', clueTa: 'வடிவம் கெட்டுச் சேதமடைந்தது' },
  malignant: { clue: 'Dangerous cell under a microscope', clueTa: 'உடலுக்குக் கேடு விளைவிக்கும் கட்டி' },
  tumour: { clue: 'Doctor checking an X-ray scan', clueTa: 'எக்ஸ்-ரேயில் தெரியும் உடல் வளர்ச்சி' },
  amputated: { clue: 'Runner sprinting with prosthetic leg', clueTa: 'அறுவை சிகிச்சையால் அகற்றப்பட்ட கால்' },
  profound: { clue: 'Deep sunlit blue ocean floor', clueTa: 'ஆழமான, மிகப் பெரிய அர்த்தம்' },
  profession: { clue: 'Doctor wearing stethoscope at work', clueTa: 'ஒருவரின் தொழில் / வேலை' },
  sorrowful: { clue: 'Sad face watching raindrops on window', clueTa: 'மழையைப் பார்த்தபடி வருத்தமான முகம்' },
  decency: { clue: 'Polite handshake & respectful smile', clueTa: 'மரியாதையான நற்பண்பு' },
  destiny: { clue: 'Winding road stretching into sunrise', clueTa: 'வாழ்க்கை செல்லும் விதியின் பாதை' },
  hijacked: { clue: 'Plane stopped on runway by force', clueTa: 'பலவந்தமாகக் கடத்தப்பட்ட விமானம்' },
  motivation: { clue: 'Coach cheering runner to the finish', clueTa: 'வெற்றிக்கு ஊக்கமளிக்கும் உற்சாகம்' },
  serious: { clue: 'Ambulance rushing with bright lights', clueTa: 'அவசரமான, தீவிரமான நிலைமை' },
  significant: { clue: 'Tall lighthouse shining over dark sea', clueTa: 'மிக முக்கியமான வழிகாட்டி விளக்கு' },

  // --- Unit 4: The Summit ---
  traverse: { clue: 'Climbers walking across snowy ridge', clueTa: 'பனி மலைச் சரிவைக் கடந்து செல்லுதல்' },
  cornice: { clue: 'Snow overhang jutting off cliff edge', clueTa: 'மலை விளிம்பில் தொங்கும் பனிக்குவியல்' },
  scrambling: { clue: 'Climbing rocks using hands & feet', clueTa: 'கையையும் காலையும் சேர்த்து ஏறுவது' },
  wriggle: { clue: 'Earthworm twisting forward in soil', clueTa: 'நெளிந்து வளைந்து நகரும் மண்புழு' },
  tantalize: { clue: 'Yummy cake held just out of reach', clueTa: 'எட்டாத இடத்தில் வைத்து ஆசை காட்டுவது' },
  crampon: { clue: 'Metal spikes strapped to snow boots', clueTa: 'பனியில் ஏற காலணியில் கட்டும் கூர் முள்' },
  gauges: { clue: 'Round pressure meter dial with needle', clueTa: 'அளவிடும் முள் கொண்ட கருவி' },
  horizon: { clue: 'Where bright sky meets the ocean', clueTa: 'வானமும் கடலும் சந்திக்கும் தொலைவு' },
  steep: { clue: 'Nearly vertical sharp rocky cliff', clueTa: 'செங்குத்தாக உயரும் கூர்மையான மலை' },
  zest: { clue: 'Happy kids jumping high on beach', clueTa: 'உற்சாகமும் ஆற்றலும் நிறைந்த துள்ளல்' },

  // --- Unit 5: The Chair ---
  portly: { clue: 'Round, cheerful plumpy teddy bear', clueTa: 'குண்டான, உருண்ட உடலமைப்பு' },
  impudent: { clue: 'Sassy child sticking tongue out', clueTa: 'மரியாதை இல்லாத குறும்பு' },
  hordes: { clue: 'Huge packed crowd filling a street', clueTa: 'தெரு நிறையக் கூடிய பெரிய கூட்டம்' },
  paraphernalia: { clue: 'Backpack packed with camping gear', clueTa: 'பயணத்திற்குத் தேவையான பொருட்கள்' },
  spluttered: { clue: 'Boiling kettle puffing loud steam pops', clueTa: 'கொதிக்கும் கெட்டிலின் சீறும் ஒலி' },
  expounded: { clue: 'Teacher explaining clearly on blackboard', clueTa: 'கரும்பலகையில் தெளிவாக விளக்குவது' },
  exasperatedly: { clue: 'Hands on head in pure annoyance', clueTa: 'மிகுந்த எரிச்சலுடன் தலையைப் பிடிப்பது' },
  bereavement: { clue: 'Gentle candle & white condolence lily', clueTa: 'அன்புக்குரியவரை இழந்த துக்கம்' },
  languorously: { clue: 'Sleepy cat stretching lazily in sun', clueTa: 'வெயிலில் சோம்பலாகப் படுத்திருக்கும் பூனை' },
  splendour: { clue: 'Golden palace glowing in night lights', clueTa: 'விளக்கில் மின்னும் பிரம்மாண்ட அரண்மனை' },
  gait: { clue: 'Steady footsteps showing walking style', clueTa: 'ஒருவர் நடக்கும் விதம் / நடை' },
  subsided: { clue: 'Stormy lake settling calm & flat', clueTa: 'சீற்றம் தணிந்து அமைதியான ஏரி' },
  sturdy: { clue: 'Solid thick wooden oak chair', clueTa: 'உறுதியாகக் கட்டப்பட்ட மர நாற்காலி' },
  seasoned: { clue: 'Colourful spices sprinkled on food', clueTa: 'மசாலா தூவிச் சுவையூட்டிய உணவு' },

  // --- Unit 6: On the Rule of the Road ---
  confusion: { clue: 'Signpost pointing 5 different ways', clueTa: 'பல திசை காட்டும் குழப்பமான பலகை' },
  peril: { clue: 'Warning sign at a steep cliff edge', clueTa: 'ஆபத்தைக் காட்டும் எச்சரிக்கைப் பலகை' },
  pedestrians: { clue: 'People walking on zebra crossing', clueTa: 'சாலையில் நடந்து செல்லும் பாதசாரிகள்' },
  chaos: { clue: 'Tangled cars stuck in messy traffic', clueTa: 'ஒழுங்கில்லாத போக்குவரத்துக் குழப்பம்' },
  anarchy: { clue: 'City crossroads with no rules at all', clueTa: 'சட்டமும் கட்டுப்பாடும் இல்லாத நிலை' },
  preserved: { clue: 'Pickles sealed safely in glass jars', clueTa: 'பாதுகாப்பாகக் கண்ணாடிப் பாத்திரத்தில் சேமிப்பது' },
  curtailed: { clue: 'Scissors snipping a long ribbon short', clueTa: 'நீளமான நாடாவைக் குறைத்து வெட்டுவது' },
  tyranny: { clue: 'Heavy iron padlock & harsh control', clueTa: 'கொடுங்கோல் அடக்குமுறை ஆட்சி' },
  insolence: { clue: 'Crossed arms & grumpy rude frown', clueTa: 'திமிரும் மரியாதை இல்லாத முகமும்' },
  interfere: { clue: 'Extra hand blocking a chess move', clueTa: 'மற்றவர் ஆட்டத்தில் குறுக்கிடுதல்' },
  contract: { clue: 'Shaking hands after signing agreement', clueTa: 'கையெழுத்திட்ட ஒப்பந்தப் பத்திரம்' },
  indifferent: { clue: 'Staring at phone & ignoring everyone', clueTa: 'எதையும் கண்டுகொள்ளாத அலட்சியம்' },
  fancy: { clue: 'Colourful hot air balloon daydream', clueTa: 'திடீர் ஆசையும் கற்பனையும்' },
  shandy: { clue: 'Tall glass of cold fizzy lemonade', clueTa: 'குளிர்ந்த எலுமிச்சைப் பானம்' },
  ridiculous: { clue: 'Silly clown wearing giant shoes', clueTa: 'சிரிப்பு வரவழைக்கும் வேடிக்கை' },
  conventional: { clue: 'Everyday family meal at table', clueTa: 'வழக்கமான சாதாரண முறை' },
  accommodate: { clue: 'Warm open living room welcoming guests', clueTa: 'அனைவரும் இணக்கமாகப் பொருந்துதல்' },

  // --- Remaining Antonyms (Sets 2–12) ---
  anticipation: { clue: 'Excitedly about to open a gift box', clueTa: 'பரிசைத் திறக்கும் ஆவலான எதிர்பார்ப்பு' },
  fortuitously: { clue: 'Finding a lucky four-leaf clover', clueTa: 'அதிர்ஷ்டமாகக் கிடைத்த நல்ல வாய்ப்பு' },
  banter: { clue: 'Friends laughing & joking playfully', clueTa: 'நண்பர்களின் ஜாலியான கேலிப் பேச்சு' },
  inauspicious: { clue: 'Dark storm clouds & sharp lightning', clueTa: 'கெட்ட சகுனம் போன்ற கருமேகம்' },
  rejected: { clue: 'Big red NO stamp on a paper', clueTa: 'மறுத்துத் தள்ளுபடி செய்தல்' },
  frequently: { clue: 'Alarm clock ringing every morning', clueTa: 'அடிக்கடி தொடர்ந்து நிகழ்வது' },
  practical: { clue: 'Useful tools on a wooden workbench', clueTa: 'நடைமுறையில் பயனுள்ள கருவிகள்' },
  shallow: { clue: 'Clear stream showing smooth pebbles', clueTa: 'ஆழம் இல்லாத தெளிந்த நீரோடை' },
  arrival: { clue: 'Train pulling smoothly into platform', clueTa: 'நிலையத்திற்கு வந்து சேர்தல்' },
  sufficient: { clue: 'Overflowing basket of fresh fruits', clueTa: 'போதுமான அளவு நிறைந்த பழக்கூடை' },
  liberty: { clue: 'Birds flying free in bright blue sky', clueTa: 'தடையின்றிப் பறக்கும் சுதந்திரம்' },
  rare: { clue: 'Sparkling rare blue Morpho butterfly', clueTa: 'மிக அரிதாகத் தென்படும் வண்ணத்துப்பூச்சி' },
  fiction: { clue: 'Glowing storybook of pretend worlds', clueTa: 'கற்பனைக் கதை நிறைந்த புத்தகம்' },
  benign: { clue: 'Gentle butterfly resting on a hand', clueTa: 'தீங்கில்லாத மென்மையான இயல்பு' },
  boredom: { clue: 'Resting chin lazily at empty desk', clueTa: 'சுவாரஸ்யம் இல்லாத சலிப்பு' },
  crest: { clue: 'Flag planted on highest snowy peak', clueTa: 'மலையின் மிக உயர்ந்த சிகரம்' },
  concealed: { clue: 'Cute kitten hiding under a blanket', clueTa: 'போர்வைக்குள் ஒளிந்திருக்கும் பூனை' },
  delight: { clue: 'Happy child laughing on a swing', clueTa: 'பெரும் மகிழ்ச்சியும் சிரிப்பும்' },
  descending: { clue: 'Walking downward step by step', clueTa: 'படிகளில் கீழே இறங்குதல்' },
  primitive: { clue: 'Ancient stone tools from long ago', clueTa: 'பழங்கால எளிய கற்கருவிகள்' },
  fearful: { clue: 'Scared little cat backing away', clueTa: 'பயந்த நிலையில் பின்வாங்குதல்' },
  diffidence: { clue: 'Shy fox peeking softly in snow', clueTa: 'தயக்கமும் கூச்ச சுபாவமும்' },
  criticize: { clue: 'Judge tapping gavel pointing at faults', clueTa: 'குறைகளை மட்டுமே சுட்டிக்காட்டுவது' },
  tiny: { clue: 'Little ladybug resting on fingertip', clueTa: 'மிக மிகச் சிறிய வண்டு' },
  fierce: { clue: 'Bold wild tiger roaring loudly', clueTa: 'ஆக்ரோஷமான, பயங்கரமான புலி' },
  scrambled: { clue: 'Tangled colourful balls of yarn', clueTa: 'ஒழுங்கின்றிச் சிக்கலாகக் கலந்தது' },
  advantage: { clue: 'Shiny gold medal for first place', clueTa: 'முன்னிலை தரும் நல்ல நன்மை' },
  frequent: { clue: 'Busy bus arriving again & again', clueTa: 'மீண்டும் மீண்டும் தொடர்ந்து வருவது' },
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
  const slug = getVocabSlug(word);
  return VOCAB_IMAGE_SLUGS.has(slug) ? `/vocab-images/${slug}.webp` : null;
}

export function getVocabCartoon(word) {
  if (!word) return null;
  const slug = getVocabSlug(word);
  const meta = VOCAB_CLUES[slug];
  const hasImg = VOCAB_IMAGE_SLUGS.has(slug);
  if (!meta && !hasImg) return null;
  return {
    src: hasImg ? `/vocab-images/${slug}.webp` : null,
    clue: meta?.clue || '',
    clueTa: meta?.clueTa || '',
  };
}
