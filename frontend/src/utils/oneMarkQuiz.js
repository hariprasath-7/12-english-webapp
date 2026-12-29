/**
 * One-Marks quiz helpers:
 *  - getRelatedWords(): English + Tamil related vocabulary for every item
 *  - buildQuestion(): hard-multiple-choice question builder (near-miss distractors)
 *  - buildMatchPairs(): pairs for the Match quiz game
 */

/* ------------------------------------------------------------------ */
/* Deterministic helpers                                               */
/* ------------------------------------------------------------------ */

export function hashString(str) {
  let h = 2166136261;
  const text = String(str ?? '');
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function seededShuffle(list, seed = '') {
  const arr = [...(list || [])];
  let state = hashString(seed) || 1;
  const next = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i -= 1) {
    const j = Math.floor(next() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function uniqStrings(values) {
  const out = [];
  const seen = new Set();
  for (const value of values) {
    const text = String(value ?? '').trim();
    if (!text) continue;
    const key = text.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(text);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Related words (English + Tamil)                                     */
/* ------------------------------------------------------------------ */

const TOPIC_RELATED = {
  abbreviation: {
    en: ['acronym', 'short form', 'full form', 'expansion'],
    ta: ['சுருக்கெழுத்து', 'முழு வடிவம்', 'சுருக்கம்', 'விரிவாக்கம்'],
  },
  compound: {
    en: ['compound word', 'combined word', 'two words joined'],
    ta: ['கூட்டுச்சொல்', 'இருசொல் இணைப்பு', 'இரண்டு சொற்களின் கூட்டு'],
  },
  foreign: {
    en: ['foreign phrase', 'borrowed word', 'loanword'],
    ta: ['பிறமொழிச் சொல்', 'வேற்றுமொழிச் சொல்', 'அயல்மொழிச் சொல்'],
  },
  blended: {
    en: ['portmanteau', 'word blend', 'combined word'],
    ta: ['கலப்புச்சொல்', 'இணைந்த சொல்', 'சுருக்க இணைப்பு'],
  },
  british_american: {
    en: ['UK English', 'US English', 'spelling difference'],
    ta: ['பிரிட்டிஷ் ஆங்கிலம்', 'அமெரிக்க ஆங்கிலம்', 'எழுத்துக்கூட்டு வேறுபாடு'],
  },
  clipped: {
    en: ['shortened word', 'short form', 'abbreviation'],
    ta: ['சுருக்கிய சொல்', 'குறுக்கிய சொல்', 'குறுஞ்சொல்'],
  },
  definition: {
    en: ['word meaning', 'definition', 'term'],
    ta: ['சொல் வரையறை', 'பொருள்', 'விளக்கம்'],
  },
  prefix: {
    en: ['word beginning', 'affix', 'root word'],
    ta: ['முன்னொட்டு', 'முன்சேர்க்கை', 'வேர்ச்சொல்'],
  },
  suffix: {
    en: ['word ending', 'affix', 'root word'],
    ta: ['பின்னொட்டு', 'பின்சேர்க்கை', 'வேர்ச்சொல்'],
  },
  relative_pronoun: {
    en: ['relative clause', 'joining word', 'connector'],
    ta: ['தொடர்புப் பெயர்ச்சொல்', 'இணைப்புச்சொல்', 'தொடர் இணைப்பு'],
  },
  idiom: {
    en: ['phrase', 'expression', 'figure of speech'],
    ta: ['மரபுத்தொடர்', 'சொற்றொடர் பொருள்', 'உள்ளுறைப் பொருள்'],
  },
  polite: {
    en: ['courtesy word', 'respectful phrase', 'etiquette'],
    ta: ['மரியாதையான சொல்', 'நயமான சொல்', 'கண்ணியமான சொல்'],
  },
  phrasal_verb: {
    en: ['verb + particle', 'multi-word verb', 'idiomatic verb'],
    ta: ['வினைச்சொற்றொடர்', 'கூட்டுவினை', 'துணைவினைத் தொடர்'],
  },
  singular_plural: {
    en: ['singular', 'plural', 'singular to plural'],
    ta: ['ஒருமை', 'பன்மை', 'ஒருமை–பன்மை'],
  },
  syllabification: {
    en: ['syllable', 'syllable count', 'word division'],
    ta: ['அசை', 'அசைப்பிரிவு', 'சொல் பிரிப்பு'],
  },
};

const ABBR_GROUP = {
  Exam: {
    en: ['competitive exam', 'entrance test'],
    ta: ['தேர்வு', 'நுழைவுத்தேர்வு', 'தகுதித் தேர்வு'],
  },
  Tax: {
    en: ['indirect tax', 'levy', 'duty'],
    ta: ['வரி', 'மறைமுக வரி', 'சுங்கம்'],
  },
  Govt: {
    en: ['government body', 'ministry'],
    ta: ['அரசு', 'அரசு அமைப்பு', 'துறை'],
  },
  Telecom: {
    en: ['call code', 'phone service'],
    ta: ['தொலைத்தொடர்பு', 'தொலைபேசி சேவை', 'அழைப்புக் குறியீடு'],
  },
  Degree: {
    en: ['degree', 'qualification'],
    ta: ['பட்டம்', 'கல்வித் தகுதி'],
  },
  School: {
    en: ['school committee', 'campus'],
    ta: ['பள்ளி', 'பள்ளிக் குழு'],
  },
  Medical: {
    en: ['hospital', 'healthcare'],
    ta: ['மருத்துவம்', 'மருத்துவமனை', 'சிகிச்சை'],
  },
  Education: {
    en: ['education board', 'academic'],
    ta: ['கல்வி', 'கல்வி வாரியம்', 'கல்வி நிறுவனம்'],
  },
  Tech: {
    en: ['technology', 'device', 'computing'],
    ta: ['தொழில்நுட்பம்', 'கருவி', 'கணினி'],
  },
  Economy: {
    en: ['economy', 'national income'],
    ta: ['பொருளாதாரம்', 'நாட்டு வருமானம்'],
  },
  Status: {
    en: ['citizen status', 'resident'],
    ta: ['அந்தஸ்து', 'குடியுரிமை', 'குடிமகன் நிலை'],
  },
  Sports: {
    en: ['sports body', 'tournament'],
    ta: ['விளையாட்டு', 'விளையாட்டு அமைப்பு', 'போட்டி'],
  },
  Bank: {
    en: ['banking', 'money machine'],
    ta: ['வங்கி', 'பணம் எடுக்கும் இயந்திரம்'],
  },
  Global: {
    en: ['international', 'worldwide'],
    ta: ['உலகம்', 'சர்வதேசம்', 'உலகளாவிய'],
  },
  Agency: {
    en: ['intelligence agency', 'secret service'],
    ta: ['உளவுத்துறை', 'பாதுகாப்பு அமைப்பு', 'ரகசிய சேவை'],
  },
  Country: {
    en: ['nation', 'country'],
    ta: ['நாடு', 'தேசம்'],
  },
  Service: {
    en: ['volunteer service', 'welfare'],
    ta: ['சேவை', 'தொண்டு சேவை', 'நலன்'],
  },
  Social: {
    en: ['social welfare', 'charity'],
    ta: ['சமூகம்', 'சமூக நலன்', 'தொண்டு அமைப்பு'],
  },
};

const COMPOUND_ROLE_TA = {
  Noun: 'பெயர்ச்சொல்',
  Verb: 'வினைச்சொல்',
  Gerund: 'தொழிற்பெயர்',
  Adjective: 'பெயரடை',
  Adverb: 'வினையடை',
  Preposition: 'முன்இடைச்சொல்',
};

const SYLLABLE_TA = {
  'Monosyllabic (1)': 'ஓரசை (1)',
  'Disyllabic (2)': 'ஈரசை (2)',
  'Trisyllabic (3)': 'மூவசை (3)',
  'Tetrasyllabic (4)': 'நாலசை (4)',
  'Pentasyllabic (5)': 'ஐந்தசை (5)',
  'Polysyllabic (6)': 'பல்லசை (6+)',
};

const DEFINITION_GROUP = {
  Study: { en: ['study of', 'science of'], ta: ['ஆய்வு'] },
  Person: { en: ['person', 'profession'], ta: ['நபர்'] },
  '-mania': { en: ['mania', 'obsession'], ta: ['வெறி'] },
  '-ologist': { en: ['specialist', 'expert'], ta: ['ஆய்வாளர்'] },
  '-cide': { en: ['killing', 'killer'], ta: ['கொல்லி'] },
  '-phobia': { en: ['fear', 'phobia'], ta: ['அச்சம்'] },
  Word: { en: ['word', 'usage'], ta: ['சொல்'] },
  Medical: { en: ['medical condition'], ta: ['மருத்துவம்'] },
  Place: { en: ['place', 'building'], ta: ['இடம்'] },
};

const RELATIVE_GROUP = {
  'Person (subject)': { en: ['person', 'subject'], ta: ['நபர் (எழுவாய்)'] },
  'Person (object)': { en: ['person', 'object'], ta: ['நபர் (செயப்படுபொருள்)'] },
  'Belonging to': { en: ['possession', 'belonging'], ta: ['உடைமை'] },
  'Thing / object': { en: ['thing', 'object'], ta: ['பொருள்'] },
  Time: { en: ['time', 'moment'], ta: ['காலம்'] },
  'Animal / thing': { en: ['animal', 'thing'], ta: ['விலங்கு / பொருள்'] },
  Place: { en: ['place', 'location'], ta: ['இடம்'] },
  'People (subject)': { en: ['people', 'subject'], ta: ['மக்கள் (எழுவாய்)'] },
};

/**
 * Returns { en: string[], ta: string[] } related words for a One-Mark item.
 */
export function getRelatedWords(item, allItems = []) {
  if (!item) return { en: [], ta: [] };
  const topic = item.topic;
  const bank = TOPIC_RELATED[topic] || { en: [], ta: [] };
  const en = [];
  const ta = [];
  const addTo = (list, values, max = 5) => {
    for (const v of uniqStrings(values)) {
      if (list.length >= max) break;
      if (!list.some((x) => x.toLowerCase() === v.toLowerCase())) list.push(v);
    }
  };

  if (topic === 'abbreviation') {
    const siblings = allItems
      .filter(
        (it) =>
          it.topic === 'abbreviation' && it.slug !== item.slug && it.group_label === item.group_label && it.prompt,
      )
      .map((it) => it.prompt);
    addTo(en, siblings, 3);
    const g = ABBR_GROUP[item.group_label];
    if (g) {
      addTo(en, g.en, 5);
      addTo(ta, g.ta, 5);
    }
    addTo(en, bank.en, 5);
    addTo(ta, bank.ta, 5);
  } else {
    addTo(en, bank.en, 3);
    addTo(ta, bank.ta, 3);
  }

  if (topic === 'compound') {
    const parts = (item.hint || '').match(/([A-Za-z-]+)\s*\(([^)]+)\)/g) || [];
    const words = parts.map((p) => p.split('(')[0].trim());
    const roles = parts
      .map((p) => (p.match(/\(([^)]+)\)/) || [])[1])
      .filter(Boolean)
      .map((r) => COMPOUND_ROLE_TA[r.split('/')[0].trim()] || null)
      .filter(Boolean);
    addTo(en, words, 5);
    addTo(ta, roles, 5);
  } else if (topic === 'syllabification') {
    const split = (item.hint || '').match(/Split:\s*(.+)/i);
    if (split) addTo(en, [split[1].trim()], 5);
    if (SYLLABLE_TA[item.group_label]) addTo(ta, [SYLLABLE_TA[item.group_label]], 5);
  } else if (topic === 'definition') {
    const g = DEFINITION_GROUP[item.group_label];
    if (g) {
      addTo(en, g.en, 5);
      addTo(ta, g.ta, 5);
    }
  } else if (topic === 'blended') {
    const parts = (item.answer || '').split('+').map((s) => s.trim());
    addTo(en, parts, 5);
  } else if (topic === 'british_american' || topic === 'singular_plural') {
    addTo(en, [item.prompt, item.answer], 5);
  } else if (topic === 'prefix' || topic === 'suffix') {
    const full = (item.hint || '').match(/Forms:\s*(.+)/i);
    if (full) addTo(en, [full[1].trim()], 5);
  } else if (topic === 'relative_pronoun') {
    const g = RELATIVE_GROUP[item.group_label];
    if (g) {
      addTo(en, g.en, 5);
      addTo(ta, g.ta, 5);
    }
  }

  if (item.meaning_ta) addTo(ta, [item.meaning_ta], 5);

  return { en: en.slice(0, 5), ta: ta.slice(0, 5) };
}

/* ------------------------------------------------------------------ */
/* Hard MCQ builder                                                    */
/* ------------------------------------------------------------------ */

const WORD_CONFUSABLES = {
  International: ['Indian', 'Interstate', 'Internal'],
  Indian: ['International', 'National', 'Industrial'],
  National: ['Central', 'State', 'General'],
  Central: ['National', 'General', 'Federal'],
  Public: ['Private', 'People', 'Popular'],
  Service: ['Services', 'System', 'Scheme'],
  Services: ['Service', 'Systems', 'Schemes'],
  Commission: ['Committee', 'Corporation', 'Council'],
  Committee: ['Commission', 'Council', 'Board'],
  Council: ['Board', 'Bureau', 'Commission'],
  Board: ['Council', 'Bureau', 'Commission'],
  Institute: ['Institution', 'Academy', 'University'],
  Institution: ['Institute', 'Academy', 'Foundation'],
  Management: ['Administration', 'Development', 'Department'],
  Development: ['Management', 'Department', 'Division'],
  Administration: ['Management', 'Association', 'Authority'],
  Association: ['Federation', 'Organization', 'Agency'],
  Organization: ['Association', 'Institute', 'Authority'],
  Agency: ['Authority', 'Bureau', 'Service'],
  System: ['Scheme', 'Service', 'Structure'],
  Testing: ['Training', 'Teaching', 'Test'],
  Training: ['Testing', 'Learning', 'Teaching'],
  Goods: ['Good', 'Products', 'Items'],
  Tax: ['Cess', 'Duty', 'Levy'],
  Business: ['Trade', 'Commerce', 'Industry'],
  Processing: ['Process', 'Processor', 'Programming'],
  Unit: ['Units', 'System', 'Section'],
  Display: ['Screen', 'Monitor', 'Panel'],
  Diode: ['Triode', 'Transistor', 'Emitter'],
  Positioning: ['Position', 'Location', 'Tracking'],
  Global: ['World', 'Universal', 'International'],
  Domestic: ['National', 'Internal', 'Local'],
  Product: ['Output', 'Income', 'Produce'],
  Imaging: ['Image', 'Scanning', 'Photography'],
  Intensive: ['Critical', 'Emergency', 'Special'],
  Care: ['Cure', 'Ward', 'Treatment'],
  Cadet: ['Student', 'Youth', 'Officer'],
  Corps: ['Force', 'Group', 'Wing'],
  Resident: ['Living', 'Overseas', 'Citizen'],
  Teller: ['Counter', 'Banker', 'Clerk'],
  Machine: ['System', 'Terminal', 'Device'],
  Automated: ['Automatic', 'Electronic', 'Modern'],
  Eligibility: ['Eligible', 'Entrance', 'Admission'],
  Entrance: ['Eligibility', 'Admission', 'Aptitude'],
  Test: ['Testing', 'Exam', 'Examination'],
  Administrative: ['Administration', 'Management', 'Executive'],
  Research: ['Study', 'Survey', 'Investigation'],
  Analysis: ['Examination', 'Investigation', 'Review'],
  Wing: ['Branch', 'Division', 'Unit'],
  Secret: ['Special', 'Security', 'Hidden'],
  Intelligence: ['Security', 'Information', 'Investigation'],
  Security: ['Safety', 'Intelligence', 'Protection'],
  Federal: ['Central', 'National', 'State'],
  Ministry: ['Department', 'Board', 'Council'],
  State: ['National', 'Central', 'Public'],
  Human: ['Manpower', 'Personal', 'Social'],
  Resource: ['Resources', 'Development', 'Service'],
  Secondary: ['Higher', 'Primary', 'Senior'],
  Education: ['Schooling', 'Learning', 'Training'],
  Medical: ['Health', 'Clinical', 'Medicine'],
  South: ['Southern', 'East', 'West'],
  Asian: ['Asia', 'Indian', 'Pacific'],
  Regional: ['National', 'Local', 'Area'],
  Cooperation: ['Corporation', 'Collaboration', 'Coordination'],
  Referee: ['Umpire', 'Judge', 'Match official'],
  Stopped: ['Suspended', 'Halted', 'Ended'],
  Contest: ['Competition', 'Match', 'Game'],
};

const FIXED_OPTION_TOPICS = new Set(['compound', 'relative_pronoun', 'syllabification', 'prefix', 'suffix']);

function nearMissFullForms(item, allItems) {
  const correct = String(item.answer || '').trim();
  const words = correct.split(/\s+/);
  const candidates = new Set();
  words.forEach((word, idx) => {
    const base = word.replace(/[^A-Za-z]/g, '');
    const alts = WORD_CONFUSABLES[base];
    if (!alts) return;
    for (const alt of alts) {
      if (!alt || alt.toLowerCase() === base.toLowerCase()) continue;
      const next = [...words];
      next[idx] = word.replace(base, alt);
      const candidate = next.join(' ');
      if (candidate.toLowerCase() !== correct.toLowerCase()) candidates.add(candidate);
    }
  });
  const realAnswers = new Set(
    allItems
      .filter((it) => it.slug !== item.slug)
      .map((it) =>
        String(it.answer || '')
          .trim()
          .toLowerCase(),
      ),
  );
  return [...candidates].filter((c) => !realAnswers.has(c.toLowerCase()));
}

function nearMissAcronyms(item, allItems) {
  const acronym = String(item.prompt || '').trim();
  const out = new Set();
  for (let i = 0; i < acronym.length - 1; i += 1) {
    if (acronym[i] === acronym[i + 1]) continue;
    out.add(acronym.slice(0, i) + acronym[i + 1] + acronym[i] + acronym.slice(i + 2));
  }
  const realAcronyms = new Set(
    allItems
      .filter((it) => it.slug !== item.slug)
      .map((it) =>
        String(it.prompt || '')
          .trim()
          .toUpperCase(),
      ),
  );
  return [...out].filter((x) => x.toUpperCase() !== acronym.toUpperCase() && !realAcronyms.has(x.toUpperCase()));
}

function buildAbbreviationQuestion(item, allItems, seed, forcedDirection = null) {
  // Strictly Acronym <-> Full Form (no example/clue questions)
  const mode =
    forcedDirection === 'forward' || forcedDirection === 'reverse'
      ? forcedDirection
      : hashString(seed) % 2 === 0
        ? 'reverse'
        : 'forward';
  const sameGroup = allItems.filter(
    (it) => it.slug !== item.slug && it.topic === 'abbreviation' && it.group_label === item.group_label,
  );
  const others = allItems.filter(
    (it) => it.slug !== item.slug && it.topic === 'abbreviation' && it.group_label !== item.group_label,
  );

  if (mode === 'reverse') {
    const near = seededShuffle(nearMissAcronyms(item, allItems), `${seed}-near-acr`);
    const siblings = seededShuffle(sameGroup.map((it) => it.prompt).filter(Boolean), `${seed}-sib-acr`);
    const otherAcronyms = seededShuffle(others.map((it) => it.prompt).filter(Boolean), `${seed}-other-acr`);
    const distractors = [];
    const push = (list, maxNear) => {
      let added = 0;
      for (const value of list) {
        if (distractors.length >= 3 || added >= maxNear) break;
        if (!value) continue;
        if (value.toUpperCase() === item.prompt.toUpperCase()) continue;
        if (distractors.some((d) => d.toUpperCase() === value.toUpperCase())) continue;
        distractors.push(value);
        added += 1;
      }
    };
    push(near, 2);
    push(siblings, 1);
    push(otherAcronyms, 1);
    if (distractors.length < 3) push(near, 3);
    if (distractors.length < 3) push(otherAcronyms, 3);
    return {
      prompt: item.answer,
      answer: item.prompt,
      options: seededShuffle([item.prompt, ...distractors.slice(0, 3)], `${seed}-opts`),
      direction: 'reverse',
      instruction: 'Full form given — pick the correct acronym',
    };
  }

  const near = seededShuffle(nearMissFullForms(item, allItems), `${seed}-near-full`);
  const siblings = seededShuffle(sameGroup.map((it) => it.answer).filter(Boolean), `${seed}-sib-full`);
  const otherAnswers = seededShuffle(others.map((it) => it.answer).filter(Boolean), `${seed}-other-full`);
  const distractors = [];
  const push = (list, max) => {
    let added = 0;
    for (const value of list) {
      if (distractors.length >= 3 || added >= max) break;
      if (!value) continue;
      if (value.toLowerCase() === item.answer.toLowerCase()) continue;
      if (distractors.some((d) => d.toLowerCase() === value.toLowerCase())) continue;
      distractors.push(value);
      added += 1;
    }
  };
  push(near, 2);
  push(siblings, 1);
  push(otherAnswers, 1);
  if (distractors.length < 3) push(near, 3);
  if (distractors.length < 3) push(otherAnswers, 3);
  return {
    prompt: item.prompt,
    answer: item.answer,
    options: seededShuffle([item.answer, ...distractors.slice(0, 3)], `${seed}-opts`),
    direction: 'forward',
    instruction: 'Acronym given — pick the correct full form',
  };
}

const COMPOUND_MIRROR_PATTERNS = {
  'gerund + noun': ['Noun + Gerund', 'Noun + Verb', 'Adjective + Noun'],
  'noun + gerund': ['Gerund + Noun', 'Noun + Verb', 'Noun + Noun'],
  'noun + verb': ['Verb + Noun', 'Noun + Gerund', 'Noun + Noun'],
  'verb + noun': ['Noun + Verb', 'Gerund + Noun', 'Adjective + Noun'],
  'noun + adjective': ['Adjective + Noun', 'Noun + Noun', 'Noun + Verb'],
  'adjective + noun': ['Noun + Adjective', 'Noun + Noun', 'Verb + Noun'],
  'preposition + noun': ['Preposition + Verb', 'Adverb + Verb', 'Noun + Noun'],
  'preposition + verb': ['Preposition + Noun', 'Adverb + Verb', 'Verb + Noun'],
  'adverb + verb': ['Preposition + Verb', 'Verb + Noun', 'Noun + Verb'],
  'noun + noun': ['Noun + Verb', 'Adjective + Noun', 'Noun + Gerund'],
};

const SYLLABLE_ORDER = [
  'Monosyllabic (1)',
  'Disyllabic (2)',
  'Trisyllabic (3)',
  'Tetrasyllabic (4)',
  'Pentasyllabic (5)',
  'Polysyllabic (6)',
];

function buildTopicOptions(item, allItems, seed) {
  const apiOptions = uniqStrings(Array.isArray(item.options) ? item.options : []);
  if (item.topic === 'syllabification') {
    const idx = SYLLABLE_ORDER.findIndex((s) => s.toLowerCase() === String(item.answer || '').toLowerCase());
    if (idx !== -1) {
      const neighbors = SYLLABLE_ORDER.filter((_, i) => i !== idx)
        .sort((a, b) => Math.abs(SYLLABLE_ORDER.indexOf(a) - idx) - Math.abs(SYLLABLE_ORDER.indexOf(b) - idx))
        .slice(0, 3);
      return seededShuffle(uniqStrings([item.answer, ...neighbors]), `${seed}-syl-opts`);
    }
  }
  if (FIXED_OPTION_TOPICS.has(item.topic)) {
    const opts = uniqStrings([item.answer, ...apiOptions]).slice(0, 4);
    return seededShuffle(opts, `${seed}-opts`);
  }
  const sameGroup = allItems
    .filter(
      (it) =>
        it.slug !== item.slug &&
        it.topic === item.topic &&
        it.group_label === item.group_label &&
        it.answer &&
        it.answer.toLowerCase() !== item.answer.toLowerCase(),
    )
    .map((it) => it.answer);
  const sameTopic = allItems
    .filter(
      (it) =>
        it.slug !== item.slug &&
        it.topic === item.topic &&
        it.answer &&
        it.answer.toLowerCase() !== item.answer.toLowerCase(),
    )
    .map((it) => it.answer);
  const pool = sameGroup.length >= 3 ? sameGroup : sameTopic.length >= 3 ? sameTopic : apiOptions;
  const uniquePool = uniqStrings(pool).filter((v) => v.toLowerCase() !== item.answer.toLowerCase());
  const picked = seededShuffle(uniquePool, `${seed}-pick`).slice(0, 3);
  const opts = uniqStrings([item.answer, ...picked]);
  if (opts.length < 4) {
    for (const value of seededShuffle(apiOptions, `${seed}-fill`)) {
      if (opts.length >= 4) break;
      if (!opts.some((o) => o.toLowerCase() === value.toLowerCase())) opts.push(value);
    }
  }
  return seededShuffle(opts.slice(0, 4), `${seed}-opts`);
}

function buildCompoundPatternOptions(item, allItems, seed) {
  const ansKey = String(item.answer || '').trim().toLowerCase();
  const preferredMirrors = COMPOUND_MIRROR_PATTERNS[ansKey] || [];
  const allPatterns = uniqStrings([
    ...preferredMirrors,
    ...allItems.filter((it) => it.topic === 'compound').map((it) => it.answer),
    ...(Array.isArray(item.options) ? item.options : []),
  ]).filter((p) => p && p.toLowerCase() !== ansKey);

  // Guarantee exact mirror/look-alike patterns appear FIRST (e.g. Gerund+Noun <-> Noun+Gerund)
  const chosen = [];
  for (const m of preferredMirrors) {
    if (chosen.length >= 3) break;
    if (m.toLowerCase() !== ansKey && !chosen.some((x) => x.toLowerCase() === m.toLowerCase())) {
      chosen.push(m);
    }
  }
  for (const p of seededShuffle(allPatterns, `${seed}-pat-fill`)) {
    if (chosen.length >= 3) break;
    if (!chosen.some((x) => x.toLowerCase() === p.toLowerCase())) chosen.push(p);
  }
  return seededShuffle([item.answer, ...chosen.slice(0, 3)], `${seed}-opts`);
}

function buildCompoundQuestion(item, allItems, seed, mode = 'mixed') {
  const wantReverse = mode === 'pattern_to_word' || (mode === 'mixed' && hashString(seed) % 2 === 0);
  if (!wantReverse) {
    return {
      prompt: item.prompt,
      answer: item.answer,
      options: buildCompoundPatternOptions(item, allItems, seed),
      direction: 'word_to_pattern',
      instruction: 'Word given — pick the compound pattern',
    };
  }

  // Pattern -> Word (Issue #13 & #14): include mirror-pattern traps FIRST (e.g. Gerund+Noun MUST face Noun+Gerund!)
  const ansLow = String(item.answer || '').trim().toLowerCase();
  const promptLow = String(item.prompt || '').trim().toLowerCase();
  const samePattern = allItems.filter(
    (it) => it.topic === 'compound' && String(it.answer || '').toLowerCase() === ansLow,
  );
  const diffPattern = allItems.filter(
    (it) =>
      it.topic === 'compound' &&
      String(it.answer || '').toLowerCase() !== ansLow &&
      String(it.prompt || '').toLowerCase() !== promptLow,
  );

  const mirrorPatterns = (COMPOUND_MIRROR_PATTERNS[ansLow] || []).map((p) => p.toLowerCase());
  const exactMirrorWords = diffPattern.filter((it) => mirrorPatterns[0] && it.answer.toLowerCase() === mirrorPatterns[0]);
  const secondaryMirrorWords = diffPattern.filter(
    (it) => mirrorPatterns.slice(1).includes(String(it.answer || '').toLowerCase()),
  );

  // Also prefer shared-word similarity traps
  const parts = promptLow.split(/\s+/);
  const similar = diffPattern.filter((it) => {
    const low = it.prompt.toLowerCase();
    return parts.some((p) => p.length > 2 && low.includes(p));
  });

  const isExcluded = (w) =>
    w.toLowerCase() === promptLow || samePattern.some((sp) => sp.prompt.toLowerCase() === w.toLowerCase());

  const picked = [];
  const addFrom = (list, maxTotal, listSeed) => {
    for (const it of seededShuffle(list, listSeed)) {
      if (picked.length >= maxTotal) break;
      const w = String(it.prompt || '').trim();
      if (!w || isExcluded(w) || picked.some((x) => x.toLowerCase() === w.toLowerCase())) continue;
      picked.push(w);
    }
  };

  // Up to 2 exact mirror words (e.g. for Gerund+Noun, pull Noun+Gerund words that ALSO contain -ing!)
  addFrom(exactMirrorWords, 2, `${seed}-cmp-m1`);
  // Fill with secondary mirror / shared-word traps, then any remaining diffPattern words
  addFrom(similar, 3, `${seed}-cmp-sim`);
  addFrom(secondaryMirrorWords, 3, `${seed}-cmp-m2`);
  addFrom(diffPattern, 3, `${seed}-cmp-diff`);

  // Fall back to Word -> Pattern if the filtered pool lacks 3 distinct compound distractors
  if (picked.length < 3) {
    return {
      prompt: item.prompt,
      answer: item.answer,
      options: buildCompoundPatternOptions(item, allItems, seed),
      direction: 'word_to_pattern',
      instruction: 'Word given — pick the compound pattern',
    };
  }

  const opts = seededShuffle([item.prompt, ...picked.slice(0, 3)], `${seed}-cmp-opts`);
  return {
    prompt: item.answer,
    answer: item.prompt,
    options: opts,
    direction: 'pattern_to_word',
    instruction: 'Pattern given — pick the matching compound word',
  };
}

/**
 * Returns what ANY quiz option actually represents (shown AFTER answering — Issue #14).
 * Shape: { label: string, hint?: string, isCompound?: boolean } | null
 */
export function getOptionExplanation(topic, option, allItems = [], direction = 'forward') {
  const opt = String(option || '').trim();
  if (!opt) return null;
  const low = opt.toLowerCase();
  const topicItems = (allItems || []).filter((it) => it && it.topic === topic);

  if (topic === 'compound') {
    if (direction === 'pattern_to_word') {
      const hit = topicItems.find((it) => String(it.prompt || '').trim().toLowerCase() === low);
      if (hit) return { label: hit.answer, hint: hit.hint || '', isCompound: true };
      return null;
    }
    // word_to_pattern: show one real syllabus example word for this pattern
    const example = topicItems.find((it) => String(it.answer || '').trim().toLowerCase() === low);
    if (example) return { label: `e.g. ${example.prompt}`, hint: example.hint || '', isCompound: true };
    return null;
  }

  if (topic === 'abbreviation') {
    if (direction === 'reverse') {
      const hit = topicItems.find((it) => String(it.prompt || '').trim().toLowerCase() === low);
      return hit ? { label: hit.answer } : { label: 'Trap spelling (not a real acronym)' };
    }
    const hit = topicItems.find((it) => String(it.answer || '').trim().toLowerCase() === low);
    return hit ? { label: hit.prompt } : { label: 'Trap full form (wrong wording)' };
  }

  if (topic === 'syllabification') {
    const hit = topicItems.find((it) => String(it.answer || '').trim().toLowerCase() === low);
    return hit ? { label: `e.g. ${hit.prompt}${hit.hint ? ` (${hit.hint.replace(/^Split:\s*/i, '')})` : ''}` } : null;
  }

  // All remaining topics: match answer back to its real syllabus prompt
  const hit = topicItems.find((it) => String(it.answer || '').trim().toLowerCase() === low);
  if (hit) {
    return {
      label: hit.meaning_ta ? `${hit.prompt} · ${hit.meaning_ta}` : `${hit.prompt}`,
    };
  }
  return null;
}

/**
 * Builds a quiz question for the given item.
 *  - Abbreviation items flip direction and use near-miss distractors (Issue #12)
 *  - Compound items support Pattern -> Word (Issue #13) and Word -> Pattern
 *  - All other topics prefer same-group / near-miss distractors
 */
export function buildQuestion(item, allItems = [], seedStr = '', compoundMode = 'mixed', forcedDirection = null) {
  if (!item) return null;
  const seed = `${item.slug}-${seedStr}`;
  if (item.topic === 'abbreviation') {
    return buildAbbreviationQuestion(item, allItems, seed, forcedDirection);
  }
  if (item.topic === 'compound') {
    return buildCompoundQuestion(item, allItems, seed, compoundMode);
  }
  return {
    prompt: item.prompt,
    answer: item.answer,
    options: buildTopicOptions(item, allItems, seed),
    direction: 'forward',
    instruction: null,
  };
}

/* ------------------------------------------------------------------ */
/* Match quiz pairs                                                    */
/* ------------------------------------------------------------------ */

function matchRightValue(item) {
  const topic = item.topic;
  if (topic === 'syllabification') {
    return (
      String(item.hint || '')
        .replace(/^Split:\s*/i, '')
        .trim() || item.answer
    );
  }
  if (topic === 'prefix' || topic === 'suffix') {
    return (
      String(item.hint || '')
        .replace(/^Forms:\s*/i, '')
        .trim() || item.answer
    );
  }
  if (topic === 'compound') {
    // Use the exact word-role breakdown (e.g. "bus (Noun) + stop (Verb)") so filtered groups stay playable
    return item.hint ? String(item.hint).trim() : item.answer;
  }
  return item.answer;
}

/**
 * Builds match-game pairs { id, left, right, note, ta } from one-mark items.
 * Right-side duplicates are skipped so the matching is unambiguous.
 */
export function buildMatchPairs(items = [], seedStr = 'match') {
  const seenRight = new Set();
  const pairs = [];
  for (const item of items) {
    if (!item || !item.prompt || !item.answer) continue;
    const left = String(item.prompt).replace(/___/g, '____').trim();
    const right = String(matchRightValue(item)).trim();
    const key = right.toLowerCase();
    if (!left || !right || seenRight.has(key)) continue;
    seenRight.add(key);
    pairs.push({
      id: item.slug,
      left,
      right,
      ta: item.meaning_ta || '',
      note: item.topic === 'compound' ? item.hint || '' : '',
    });
  }
  return seededShuffle(pairs, seedStr);
}
