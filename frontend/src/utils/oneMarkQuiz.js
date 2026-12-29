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
    ta: ['கூட்டுச்சொல்', 'இணைச்சொல்', 'இரண்டு சொற்களின் கூட்டு'],
  },
  foreign: {
    en: ['foreign phrase', 'borrowed word', 'loanword'],
    ta: ['வேற்றுமொழிச் சொல்', 'அயல்சொல்', 'கடன் வாங்கிய சொல்'],
  },
  blended: {
    en: ['portmanteau', 'word blend', 'combined word'],
    ta: ['கலப்புச்சொல்', 'கலவைச்சொல்', 'இணைச்சொல்'],
  },
  british_american: {
    en: ['UK English', 'US English', 'spelling difference'],
    ta: ['பிரிட்டிஷ் ஆங்கிலம்', 'அமெரிக்க ஆங்கிலம்', 'வேற்றுமை எழுத்து'],
  },
  clipped: {
    en: ['shortened word', 'short form', 'abbreviation'],
    ta: ['சுருக்கிய சொல்', 'குறுக்கச்சொல்', 'சுருக்கம்'],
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
    ta: ['தொடர்புச்சொல்', 'இணைப்புச்சொல்', 'இடைச்சொல்'],
  },
  idiom: {
    en: ['phrase', 'expression', 'figure of speech'],
    ta: ['மரபுத்தொடர்', 'பழமொழி', 'உருவகம்'],
  },
  polite: {
    en: ['courtesy word', 'respectful phrase', 'etiquette'],
    ta: ['மரியாதையான சொல்', 'நயமான சொல்', 'கண்ணியமான சொல்'],
  },
  phrasal_verb: {
    en: ['verb + particle', 'multi-word verb', 'idiomatic verb'],
    ta: ['வினைச் சொற்றொடர்', 'கூட்டுவினை', 'இணைவினை'],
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
    ta: ['அந்தஸ்து', 'குடியுரிமை', 'வெளிநாட்டு வாழ்வு'],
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
    ta: ['நாடு', 'நாடு / தேசம்'],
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
  Gerund: 'பெயர்வினை',
  Adjective: 'உரிச்சொல்',
  Adverb: 'வினையுரிச்சொல்',
  Preposition: 'முன்னிடைச்சொல்',
};

const SYLLABLE_TA = {
  'Monosyllabic (1)': 'ஓரசை (1)',
  'Disyllabic (2)': 'ஈரசை (2)',
  'Trisyllabic (3)': 'மூவசை (3)',
  'Tetrasyllabic (4)': 'நாறசை (4)',
  'Pentasyllabic (5)': 'ஐந்தசை (5)',
  'Polysyllabic (6)': 'பல அசை (6+)',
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
  const mode =
    forcedDirection || (hashString(seed) % 3 === 0 ? 'clue' : hashString(seed) % 2 === 0 ? 'reverse' : 'forward');
  const sameGroup = allItems.filter(
    (it) => it.slug !== item.slug && it.topic === 'abbreviation' && it.group_label === item.group_label,
  );
  const others = allItems.filter(
    (it) => it.slug !== item.slug && it.topic === 'abbreviation' && it.group_label !== item.group_label,
  );

  // Mode 3: Usage Clue -> Acronym (hard! tests real understanding, zero letter giveaways)
  if (mode === 'clue' && item.hint) {
    const siblings = seededShuffle(sameGroup.map((it) => it.prompt).filter(Boolean), `${seed}-clue-sib`);
    const otherAcronyms = seededShuffle(others.map((it) => it.prompt).filter(Boolean), `${seed}-clue-oth`);
    const distractors = uniqStrings([...siblings, ...otherAcronyms])
      .filter((x) => x.toUpperCase() !== item.prompt.toUpperCase())
      .slice(0, 3);
    if (distractors.length === 3) {
      return {
        prompt: `Which acronym means: "${item.hint}"?`,
        answer: item.prompt,
        options: seededShuffle([item.prompt, ...distractors], `${seed}-clue-opts`),
        direction: 'clue',
        instruction: 'Real-life clue — pick the right acronym',
      };
    }
  }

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

function buildTopicOptions(item, allItems, seed) {
  const apiOptions = uniqStrings(Array.isArray(item.options) ? item.options : []);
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

function buildCompoundQuestion(item, allItems, seed, mode = 'mixed') {
  const wantReverse = mode === 'pattern_to_word' || (mode === 'mixed' && hashString(seed) % 2 === 0);
  if (!wantReverse) {
    return {
      prompt: item.prompt,
      answer: item.answer,
      options: buildTopicOptions(item, allItems, seed),
      direction: 'word_to_pattern',
      instruction: 'Word given — pick the compound pattern',
    };
  }

  // Pattern -> Word (Issue #13: "Question should be Verb + Noun and we select the appropriate word")
  const samePattern = allItems.filter(
    (it) => it.topic === 'compound' && it.answer.toLowerCase() === item.answer.toLowerCase(),
  );
  const diffPattern = allItems.filter(
    (it) =>
      it.topic === 'compound' &&
      it.answer.toLowerCase() !== item.answer.toLowerCase() &&
      it.prompt.toLowerCase() !== item.prompt.toLowerCase(),
  );
  // Prefer tricky distractors sharing the first or second word part or similar length
  const parts = String(item.prompt || '')
    .toLowerCase()
    .split(/\s+/);
  const similar = diffPattern.filter((it) => {
    const low = it.prompt.toLowerCase();
    return parts.some((p) => p.length > 2 && low.includes(p));
  });
  const pool = uniqStrings([
    ...seededShuffle(
      similar.map((x) => x.prompt),
      `${seed}-cmp-sim`,
    ),
    ...seededShuffle(
      diffPattern.map((x) => x.prompt),
      `${seed}-cmp-diff`,
    ),
  ]).filter(
    (w) =>
      w.toLowerCase() !== item.prompt.toLowerCase() &&
      !samePattern.some((sp) => sp.prompt.toLowerCase() === w.toLowerCase()),
  );

  // Fall back to Word -> Pattern if the filtered pool lacks 3 distinct compound distractors
  if (pool.length < 3) {
    return {
      prompt: item.prompt,
      answer: item.answer,
      options: buildTopicOptions(item, allItems, seed),
      direction: 'word_to_pattern',
      instruction: 'Word given — pick the compound pattern',
    };
  }

  const opts = seededShuffle([item.prompt, ...pool.slice(0, 3)], `${seed}-cmp-opts`);
  return {
    prompt: item.answer,
    answer: item.prompt,
    options: opts,
    direction: 'pattern_to_word',
    instruction: 'Pattern given — pick the matching compound word',
  };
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
  if (topic === 'abbreviation' && item.hint) {
    // Match Acronym <-> Real-life Meaning / Usage so kids can't cheat by matching first letters!
    return String(item.hint).trim();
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
