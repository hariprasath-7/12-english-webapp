/** Pure helpers for the kid-friendly PYQ Easy Pass Ladder (2022–2026). */

const PART_I_TOPIC_CLUES_TA = {
  Synonyms: 'அடிக்கோடிட்ட சொல்லுக்கு ஒரே பொருள் தரும் சொல்லைத் தேர்ந்தெடுக்கவும்.',
  Antonyms: 'அடிக்கோடிட்ட சொல்லுக்கு எதிர்ச்சொல் தரும் சொல்லைத் தேர்ந்தெடுக்கவும்.',
  Abbreviation: 'கொடுக்கப்பட்ட சுருக்கெழுத்தின் சரியான முழு விரிவாக்கத்தைக் கண்டறியவும்.',
  'British / American': 'பிரிட்டிஷ் அல்லது அமெரிக்க ஆங்கில இணைச் சொல்லைக் கண்டறியவும்.',
  'Compound Word': 'கொடுக்கப்பட்ட சொல்லுடன் சேரும் சரியான கூட்டுச்சொல்லைக் கண்டறியவும்.',
  Idiom: 'இந்த மரபுத்தொடரின் உண்மையான அர்த்தத்தைக் கண்டறியவும்.',
  'Phrasal Verb': 'இந்த வாக்கியத்திற்குப் பொருந்தும் சரியான கூட்டுவினையைத் தேர்ந்தெடுக்கவும்.',
  Preposition: 'காலம் அல்லது இடத்திற்குப் பொருந்தும் சரியான முன்இடைச்சொல்லைத் தேர்ந்தெடுக்கவும்.',
  Linker: 'இரு வாக்கியங்களை இணைக்கும் சரியான இணைப்புச்சொல்லைக் கண்டறியவும்.',
  'Relative Pronoun': 'நபர், பொருள் அல்லது இடத்திற்குப் பொருந்தும் சார்புப் பெயர்ச்சொல்லைத் தேர்ந்தெடுக்கவும்.',
  'Singular / Plural': 'சரியான ஒருமை அல்லது பன்மை வடிவத்தைத் தேர்ந்தெடுக்கவும்.',
  Syllabification: 'சொல்லின் சரியான அசை எண்ணிக்கையை எண்ணித் தேர்ந்தெடுக்கவும்.',
  'Clipped Word': 'முழுச் சொல்லின் சரியான சுருக்க வடிவத்தைக் கண்டறியவும்.',
  'Blended Word': 'இரு சொற்கள் இணைந்து உருவான கலவைச்சொல்லைக் கண்டறியவும்.',
  'Foreign Word': 'பிறமொழிச் சொல்லின் சரியான ஆங்கிலப் பொருளைக் கண்டறியவும்.',
  'Prefix / Suffix': 'முன் அல்லது பின் சேரும் சரியான ஒட்டைத் தேர்ந்தெடுக்கவும்.',
  Definition: 'கொடுக்கப்பட்ட விளக்கத்திற்குப் பொருந்தும் சரியான சொல்லைத் தேர்ந்தெடுக்கவும்.',
  'Question Tag': 'வாக்கியத்தின் நேர்/எதிர் தன்மைக்கு ஏற்ப வினா வாலைத் தேர்ந்தெடுக்கவும்.',
  'Sentence Pattern': 'எழுவாய், பயனிலை, செயப்படுபொருள் வரிசையைக் கவனிக்கவும்.',
  Spelling: 'ஒவ்வொரு எழுத்தையும் மெதுவாகப் படித்துப் பார்த்துச் சரியான சொல்லைத் தேர்ந்தெடுக்கவும்.',
  'Modal Verb': 'திறன், கடமை அல்லது அனுமதியைக் குறிக்கும் துணைவினையைத் தேர்ந்தெடுக்கவும்.',
};

const DEFAULT_PART_I_CLUE_TA = 'வாக்கியத்தை மெதுவாக இருமுறை படித்துப் பொருந்தும் விடையைத் தேர்ந்தெடுக்கவும்.';

/** 1-line pure Tamil clue for Part I MCQs — explains the actual question/word first (Issue #19). */
export function getPartITamilClue(question) {
  if (!question) return DEFAULT_PART_I_CLUE_TA;
  const rawTa = String(question.explanation_ta || '').trim();
  // Prefer question-specific Tamil explanation when pure Tamil & doesn't leak English option codes.
  if (rawTa && !/[A-Za-z]/.test(rawTa)) {
    return rawTa;
  }
  const tag = question.topic_tag || '';
  if (PART_I_TOPIC_CLUES_TA[tag]) return PART_I_TOPIC_CLUES_TA[tag];
  return DEFAULT_PART_I_CLUE_TA;
}

/** Deterministic 50/50 lifeline: picks 2 wrong option codes to cross out. */
export function getFiftyFiftyRemoved(question) {
  if (!question || !Array.isArray(question.options) || question.options.length < 4) return [];
  const correct = String(question.correct_option || '').toLowerCase();
  const wrongCodes = question.options.map((o) => String(o.code || '').toLowerCase()).filter((c) => c && c !== correct);
  // Seeded offset from question slug so toggling doesn't jump around
  const hash = String(question.slug || '')
    .split('')
    .reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  if (wrongCodes.length <= 2) return wrongCodes;
  const start = hash % wrongCodes.length;
  return [wrongCodes[start], wrongCodes[(start + 1) % wrongCodes.length]];
}

const STARTER_FRAMES = {
  erc: {
    label: 'ERC Frame',
    labelTa: 'சூழல் விளக்க வடிவம்',
    template:
      'Reference: These lines are taken from the poem "____" written by ____.\n\nContext: The poet speaks about ____.\n\nExplanation: In these lines, the poet says that ____.',
  },
  poem_lines: {
    label: 'Poem Answer Frame',
    labelTa: 'கவிதை விடை வடிவம்',
    template: 'In these lines, the poet says that ____.\n(a) ____\n(b) ____',
  },
  short: {
    label: '2/3-Mark Short Frame',
    labelTa: 'குறுவினா வடிவம்',
    template: 'The author explains that ____. This shows that ____.',
  },
  paragraph: {
    label: '5-Mark Paragraph Frame',
    labelTa: 'கட்டுரை வடிவம்',
    template:
      'Title: ____\nAuthor: ____\nTheme: ____\n\nMain Points:\n1. ____\n2. ____\n3. ____\n\nMoral / Message: Thus, we learn that ____.',
  },
  summary: {
    label: 'Note-Making / Summary Frame',
    labelTa: 'சுருக்கக் குறிப்பு வடிவம்',
    template: 'Title: ____\n\nRough Copy:\n____\n\nFair Copy:\n____\n\nWords in given passage: __ | Words in fair copy: __',
  },
  letter: {
    label: 'Letter Frame',
    labelTa: 'கடித வடிவம்',
    template:
      'From:\n____\n\nTo / Dear ____,\n\nI am writing this letter to ____.\n\nThank you.\n\nYours faithfully,\n____',
  },
  story: {
    label: 'Story Frame',
    labelTa: 'கதை வடிவம்',
    template:
      'Title: ____\n\nOnce upon a time, ____. One day, ____. Finally, ____.\n\nMoral: ____',
  },
  comprehension: {
    label: 'Passage Answer Frame',
    labelTa: 'பத்தி வினா வடிவம்',
    template: '(a) ____\n(b) ____\n(c) ____\n(d) ____\n(e) ____',
  },
  transform: {
    label: 'Grammar Rewrite Frame',
    labelTa: 'இலக்கண மாற்று வடிவம்',
    template: 'Rewritten sentence: ____',
  },
  spot_error: {
    label: 'Spot & Fix Frame',
    labelTa: 'பிழை திருத்த வடிவம்',
    template: '(a) ____\n(b) ____\n(c) ____\n(d) ____\n(e) ____',
  },
  skill: {
    label: 'Skill Answer Frame',
    labelTa: 'திறன் விடை வடிவம்',
    template: '1. ____\n2. ____\n3. ____',
  },
};

export function getSentenceStarter(question) {
  if (!question) return STARTER_FRAMES.short;
  return STARTER_FRAMES[question.question_type] || STARTER_FRAMES.short;
}

/** Group all loaded papers' questions by topic_tag, sorted Most Repeated First. */
export function buildTopicDrills(papersWithQuestions = []) {
  const totalPapers = papersWithQuestions.length || 5;
  const map = new Map();

  for (const paper of papersWithQuestions) {
    const year = paper.year;
    for (const q of paper.questions || []) {
      const topic = q.topic_tag || 'General';
      if (!map.has(topic)) {
        map.set(topic, {
          topic,
          years: new Set(),
          questions: [],
          parts: new Set(),
        });
      }
      const bucket = map.get(topic);
      bucket.years.add(year);
      bucket.parts.add(q.part);
      bucket.questions.push({ ...q, _paperYear: year, _paperSlug: paper.slug });
    }
  }

  return Array.from(map.values())
    .map((b) => ({
      topic: b.topic,
      yearCount: b.years.size,
      totalPapers,
      years: Array.from(b.years).sort((a, c) => c - a),
      questionCount: b.questions.length,
      partList: Array.from(b.parts).sort(),
      isPartIOnly: b.parts.size === 1 && b.parts.has('PART_I'),
      questions: b.questions.sort((a, c) => c._paperYear - a._paperYear || a.q_number - c.q_number),
    }))
    .sort((a, b) => b.yearCount - a.yearCount || b.questionCount - a.questionCount || a.topic.localeCompare(b.topic));
}

const WARMUP_PREFERRED_TOPICS = [
  'Synonyms',
  'Antonyms',
  'Abbreviation',
  'British / American',
  'Compound Word',
  'Preposition',
  'Linker',
  'Singular / Plural',
];

/** Pick 5 beginner-friendly Part I MCQs mixed across years & core topics. */
export function pickWarmupQuestions(papersWithQuestions = [], count = 5) {
  const partI = [];
  for (const paper of papersWithQuestions) {
    for (const q of paper.questions || []) {
      if (q.part === 'PART_I' && Array.isArray(q.options) && q.options.length === 4) {
        partI.push({ ...q, _paperYear: paper.year, _paperSlug: paper.slug });
      }
    }
  }
  if (partI.length <= count) return partI;

  const picked = [];
  const usedSlugs = new Set();
  const usedTopics = new Set();
  const usedYears = new Set();

  // First pass: prefer 1 question per preferred topic & spread across years
  for (const topic of WARMUP_PREFERRED_TOPICS) {
    if (picked.length >= count) break;
    const candidates = partI.filter((q) => q.topic_tag === topic && !usedSlugs.has(q.slug));
    if (!candidates.length) continue;
    const freshYear = candidates.find((q) => !usedYears.has(q._paperYear));
    const chosen = freshYear || candidates[0];
    picked.push(chosen);
    usedSlugs.add(chosen.slug);
    usedTopics.add(topic);
    usedYears.add(chosen._paperYear);
  }

  // Fallback fill if fewer than count
  for (const q of partI) {
    if (picked.length >= count) break;
    if (usedSlugs.has(q.slug)) continue;
    picked.push(q);
    usedSlugs.add(q.slug);
  }

  return picked;
}

/** Friendly Pass & High-Score Ladder thresholds (exact 35/50/70 for 90-mark full papers). */
export function getPassLadderStatus(earned, max) {
  const safeMax = max > 0 ? max : 90;
  const isFull90 = safeMax === 90;
  const passMark = isFull90 ? 35 : Math.ceil(safeMax * (35 / 90));
  const safeZone = isFull90 ? 50 : Math.ceil(safeMax * (50 / 90));
  const starZone = isFull90 ? 70 : Math.ceil(safeMax * (70 / 90));

  if (earned >= starZone) {
    return {
      tier: 'star',
      badge: 'Star Score!',
      en: 'Amazing work! You are ready for high board marks!',
      ta: 'அருமையான முயற்சி! பொதுத்தேர்வில் சிறந்த மதிப்பெண் பெறத் தயாராகிவிட்டீர்கள்!',
      passMark,
      safeZone,
      starZone,
      tone: 'mint',
    };
  }
  if (earned >= safeZone) {
    return {
      tier: 'safe',
      badge: 'Safe Zone!',
      en: `Awesome! You are safely above pass. Reach ${starZone}+ for a Star!`,
      ta: 'மிக நன்று! பாதுகாப்பான மதிப்பெண்ணைக் கடந்துவிட்டீர்கள். இன்னும் சிறிது முயன்றால் நட்சத்திர நிலை!',
      passMark,
      safeZone,
      starZone,
      tone: 'brand',
    };
  }
  if (earned >= passMark) {
    return {
      tier: 'pass',
      badge: 'You Passed!',
      en: `Great start! You crossed ${passMark}/${safeMax}. Next goal: ${safeZone}/${safeMax} Safe Zone.`,
      ta: 'வாழ்த்துகள்! தேர்ச்சி மதிப்பெண்ணைக் கடந்துவிட்டீர்கள். அடுத்த இலக்கு பாதுகாப்பான நிலை!',
      passMark,
      safeZone,
      starZone,
      tone: 'sun',
    };
  }
  const gap = Math.max(0, passMark - earned);
  return {
    tier: 'keep_going',
    badge: `${gap} more to Pass!`,
    en: `Don't worry — practice your repeated topics & retry wrong questions to cross ${passMark}/${safeMax}.`,
    ta: 'கவலைப்பட வேண்டாம்! மீண்டும் மீண்டும் வரும் பகுதிகளைப் பயிற்சி செய்து எளிதில் தேர்ச்சி பெறலாம்.',
    passMark,
    safeZone,
    starZone,
    tone: 'rose',
  };
}
