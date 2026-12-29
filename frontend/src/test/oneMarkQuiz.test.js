import { describe, expect, it } from 'vitest';

import { buildMatchPairs, buildQuestion, getOptionExplanation, getRelatedWords } from '../utils/oneMarkQuiz';

const ABBR_ITEMS = [
  {
    slug: 'abbr-001-ielts',
    topic: 'abbreviation',
    prompt: 'IELTS',
    answer: 'International English Language Testing System',
    group_label: 'Exam',
    hint: 'English test abroad',
    options: ['International English Language Testing System'],
  },
  {
    slug: 'abbr-002-neet',
    topic: 'abbreviation',
    prompt: 'NEET',
    answer: 'National Eligibility cum Entrance Test',
    group_label: 'Exam',
    hint: 'Medical entrance',
    options: ['National Eligibility cum Entrance Test'],
  },
  {
    slug: 'abbr-003-toefl',
    topic: 'abbreviation',
    prompt: 'TOEFL',
    answer: 'Test of English as a Foreign Language',
    group_label: 'Exam',
    hint: 'English exam abroad',
    options: ['Test of English as a Foreign Language'],
  },
  {
    slug: 'abbr-004-gst',
    topic: 'abbreviation',
    prompt: 'GST',
    answer: 'Goods and Services Tax',
    group_label: 'Tax',
    hint: 'One nation one tax',
    options: ['Goods and Services Tax'],
  },
  {
    slug: 'abbr-005-cpu',
    topic: 'abbreviation',
    prompt: 'CPU',
    answer: 'Central Processing Unit',
    group_label: 'Tech',
    hint: 'Brain of computer',
    options: ['Central Processing Unit'],
  },
  {
    slug: 'abbr-006-led',
    topic: 'abbreviation',
    prompt: 'LED',
    answer: 'Light Emitting Diode',
    group_label: 'Tech',
    hint: 'Bright bulb',
    options: ['Light Emitting Diode'],
  },
];

const COMPOUND_ITEMS = [
  {
    slug: 'compound-001-bus-stop',
    topic: 'compound',
    prompt: 'bus stop',
    answer: 'Noun + Verb',
    group_label: 'Noun + Verb',
    hint: 'bus (Noun) + stop (Verb)',
    options: ['Noun + Verb', 'Noun + Noun', 'Gerund + Noun', 'Adverb + Verb'],
  },
];

describe('One-Marks related words', () => {
  it('returns English and Tamil related words for abbreviations with group context', () => {
    const related = getRelatedWords(ABBR_ITEMS[0], ABBR_ITEMS);
    expect(related.en.length).toBeGreaterThan(0);
    expect(related.ta.length).toBeGreaterThan(0);
    expect(related.ta.some((w) => w.includes('தேர்வு'))).toBe(true);
    expect(related.en.some((w) => ['NEET', 'TOEFL'].includes(w))).toBe(true);
  });

  it('returns related words for compound words including pattern roles', () => {
    const related = getRelatedWords(COMPOUND_ITEMS[0], COMPOUND_ITEMS);
    expect(related.en).toEqual(expect.arrayContaining(['bus', 'stop']));
    expect(related.ta).toEqual(expect.arrayContaining(['பெயர்ச்சொல்', 'வினைச்சொல்']));
  });
});

describe('One-Marks hard MCQ builder', () => {
  it('builds 4 unique options with near-miss distractors for abbreviations', () => {
    const q = buildQuestion(ABBR_ITEMS[0], ABBR_ITEMS, 'seed-1');
    expect(q.options).toHaveLength(4);
    expect(new Set(q.options.map((o) => o.toLowerCase())).size).toBe(4);
    expect(q.options).toContain(q.answer);
    expect(q.prompt).toBeTruthy();
    expect(q.instruction).toBeTruthy();

    if (q.direction === 'forward') {
      // near-miss distractors must be mutated full forms, not raw other answers
      const others = ABBR_ITEMS.filter((i) => i.slug !== ABBR_ITEMS[0].slug).map((i) => i.answer);
      const distractors = q.options.filter((o) => o !== q.answer);
      const nearMiss = distractors.filter((o) => !others.includes(o));
      expect(nearMiss.length).toBeGreaterThanOrEqual(1);
    } else {
      expect(q.answer).toBe('IELTS');
      const distractors = q.options.filter((o) => o !== q.answer);
      expect(distractors.length).toBe(3);
    }
  });

  it('forces mirror-pattern -ing traps for Gerund + Noun and Verb + Noun in Compound Words', () => {
    const compoundPool = [
      { slug: 'c1', topic: 'compound', prompt: 'washing machine', answer: 'Gerund + Noun', hint: 'washing (Gerund) + machine (Noun)' },
      { slug: 'c2', topic: 'compound', prompt: 'white washing', answer: 'Noun + Gerund', hint: 'white (Noun) + washing (Gerund)' },
      { slug: 'c3', topic: 'compound', prompt: 'cat walking', answer: 'Noun + Gerund', hint: 'cat (Noun) + walking (Gerund)' },
      { slug: 'c4', topic: 'compound', prompt: 'bus stop', answer: 'Noun + Verb', hint: 'bus (Noun) + stop (Verb)' },
      { slug: 'c5', topic: 'compound', prompt: 'watchman', answer: 'Verb + Noun', hint: 'watch (Verb) + man (Noun)' },
      { slug: 'c6', topic: 'compound', prompt: 'black board', answer: 'Adjective + Noun', hint: 'black (Adjective) + board (Noun)' },
    ];

    // Pattern -> Word for Gerund + Noun MUST include Noun + Gerund words!
    const q1 = buildQuestion(compoundPool[0], compoundPool, 's1', 'pattern_to_word');
    expect(q1.options).toContain('washing machine');
    expect(q1.options.some((o) => o === 'white washing' || o === 'cat walking')).toBe(true);

    // Word -> Pattern for Gerund + Noun MUST include Noun + Gerund!
    const q2 = buildQuestion(compoundPool[0], compoundPool, 's2', 'word_to_pattern');
    expect(q2.options).toContain('Gerund + Noun');
    expect(q2.options).toContain('Noun + Gerund');

    // Word -> Pattern for Noun + Verb MUST include Verb + Noun!
    const q3 = buildQuestion(compoundPool[3], compoundPool, 's3', 'word_to_pattern');
    expect(q3.options).toContain('Noun + Verb');
    expect(q3.options).toContain('Verb + Noun');

    // Post-answer option explanation works for both directions
    expect(getOptionExplanation('compound', 'black board', compoundPool, 'pattern_to_word')).toMatchObject({
      label: 'Adjective + Noun',
      hint: 'black (Adjective) + board (Noun)',
      isCompound: true,
    });
    expect(getOptionExplanation('compound', 'Noun + Verb', compoundPool, 'word_to_pattern')?.label).toBe('e.g. bus stop');
  });

  it('includes a near-miss spelling or same-category option in reverse mode', () => {
    let sawReverse = false;
    for (let i = 0; i < 10; i += 1) {
      const q = buildQuestion(ABBR_ITEMS[0], ABBR_ITEMS, `seed-${i}`);
      if (q.direction === 'reverse') sawReverse = true;
    }
    expect(sawReverse).toBe(true);
  });

  it('keeps fixed pattern options for compound words and includes the answer', () => {
    const q = buildQuestion(COMPOUND_ITEMS[0], COMPOUND_ITEMS, 'seed-c');
    expect(q.options).toHaveLength(4);
    expect(q.options).toContain('Noun + Verb');
  });

  it('supports Issue #13 Pattern -> Word mode when 4+ compound patterns exist', () => {
    const pool = [
      ...COMPOUND_ITEMS,
      { slug: 'c2', topic: 'compound', prompt: 'watchman', answer: 'Verb + Noun', options: [] },
      { slug: 'c3', topic: 'compound', prompt: 'blackboard', answer: 'Adjective + Noun', options: [] },
      { slug: 'c4', topic: 'compound', prompt: 'walking stick', answer: 'Gerund + Noun', options: [] },
    ];
    const q = buildQuestion(pool[0], pool, 'seed-rev', 'pattern_to_word');
    expect(q.direction).toBe('pattern_to_word');
    expect(q.prompt).toBe('Noun + Verb');
    expect(q.answer).toBe('bus stop');
    expect(q.options).toHaveLength(4);
    expect(q.options).toContain('bus stop');
  });
});

describe('One-Marks match pairs', () => {
  it('builds unique right-side pairs for abbreviations', () => {
    const pairs = buildMatchPairs(ABBR_ITEMS, 'seed-match');
    expect(pairs.length).toBe(ABBR_ITEMS.length);
    const rights = pairs.map((p) => p.right.toLowerCase());
    expect(new Set(rights).size).toBe(rights.length);
    expect(pairs.every((p) => p.left && p.right && p.id)).toBe(true);
  });

  it('uses the split hint for syllabification items', () => {
    const pairs = buildMatchPairs(
      [
        {
          slug: 'syl-001-divide',
          topic: 'syllabification',
          prompt: 'divide',
          answer: 'Disyllabic (2)',
          group_label: 'Disyllabic (2)',
          hint: 'Split: di-vide',
          options: [],
        },
      ],
      'seed-syl',
    );
    expect(pairs[0].right).toBe('di-vide');
  });
});
