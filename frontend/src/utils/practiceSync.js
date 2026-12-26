import { API_BASE, apiFetch } from '../services/apiClient';
import { getToken } from '../services/authStore';
import { formatPhraseHint } from './studyProgress';

const FLUSH_DELAY_MS = 2000;

let queue = [];
let flushTimer = null;
let listenersBound = false;
let flushing = false;
const onFlushedCallbacks = new Set();

export function onAttemptsFlushed(cb) {
  onFlushedCallbacks.add(cb);
  return () => onFlushedCallbacks.delete(cb);
}

function notifyFlushed() {
  onFlushedCallbacks.forEach((cb) => {
    try {
      cb();
    } catch {
      // Ignore callback errors.
    }
  });
}

function bindLifecycleListeners() {
  if (listenersBound || typeof window === 'undefined') return;
  listenersBound = true;
  window.addEventListener('pagehide', () => {
    if (queue.length > 0) flushAttempts({ keepalive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && queue.length > 0) {
      flushAttempts({ keepalive: true });
    }
  });
}

export function enqueueAttempt(item) {
  if (!item?.word_id || !item?.activity_type) return;
  bindLifecycleListeners();
  queue.push({
    word_id: item.word_id,
    activity_type: item.activity_type,
    submitted_answer: String(item.submitted_answer ?? '').slice(0, 1000),
  });
  if (queue.length >= 10) {
    flushAttempts();
    return;
  }
  if (!flushTimer) {
    flushTimer = setTimeout(() => {
      flushTimer = null;
      flushAttempts();
    }, FLUSH_DELAY_MS);
  }
}

export async function flushAttempts({ keepalive = false } = {}) {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (queue.length === 0 || (flushing && !keepalive)) return;

  const batch = queue.splice(0, 200);
  if (keepalive && typeof fetch === 'function') {
    const token = getToken();
    try {
      await fetch(`${API_BASE}/api/v1/practice/attempts/batch`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ attempts: batch }),
      });
      notifyFlushed();
    } catch {
      // Best-effort flush on tab close.
    }
    return;
  }

  flushing = true;
  try {
    await apiFetch('/practice/attempts/batch', {
      method: 'POST',
      body: { attempts: batch },
    });
    notifyFlushed();
  } catch {
    // Re-queue briefly if transient network error occurs.
    if (queue.length < 200) {
      queue = [...batch, ...queue].slice(0, 200);
    }
  } finally {
    flushing = false;
  }
}

export function primarySynonym(word) {
  const syns = (word?.synonyms || []).map((s) => (s || '').trim()).filter(Boolean);
  return syns[0] || word?.meaning_en || '';
}

function shuffle(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function lookupWrongOptionNote({ allWords, mode, selected, targetWordId }) {
  const needle = (selected || '').trim().toLowerCase();
  if (!needle) return null;
  for (const other of allWords || []) {
    if (other.word_id === targetWordId) continue;
    const unitLabel = other.lesson_number ? ` [Unit ${other.lesson_number}]` : '';
    if (mode === 'choose') {
      const synsLower = new Set((other.synonyms || []).map((s) => (s || '').trim().toLowerCase()).filter(Boolean));
      if (synsLower.has(needle)) {
        const ta = other.meaning_ta ? ` · ${other.meaning_ta}` : '';
        return `"${selected}" belongs to ${other.word}${unitLabel} (${other.meaning_en})${ta}`;
      }
    } else if ((other.meaning_en || '').trim().toLowerCase() === needle) {
      const ta = other.meaning_ta ? ` · ${other.meaning_ta}` : '';
      return `That meaning is for ${other.word}${unitLabel}${ta}`;
    }
  }
  return null;
}

function buildMcqOptions(target, mode, allWords) {
  const sameUnit = shuffle(
    allWords.filter((w) => w.word_id !== target.word_id && w.lesson_number === target.lesson_number),
  );
  const otherUnits = shuffle(
    allWords.filter((w) => w.word_id !== target.word_id && w.lesson_number !== target.lesson_number),
  );
  // Strictly prefer options from the same unit; fall back to other units only if unit has < 4 words.
  const others = sameUnit.length >= 3 ? [...sameUnit, ...otherUnits] : [...sameUnit, ...otherUnits];

  if (mode === 'choose') {
    const correct = primarySynonym(target);
    const seen = new Set((target.synonyms || []).map((s) => (s || '').trim().toLowerCase()).filter(Boolean));
    seen.add(correct.toLowerCase());
    const distractors = [];
    for (const other of others) {
      const opt = primarySynonym(other);
      if (opt && !seen.has(opt.toLowerCase())) {
        seen.add(opt.toLowerCase());
        distractors.push(opt);
      }
      if (distractors.length === 3) break;
    }
    return distractors.length === 3 ? shuffle([correct, ...distractors]) : null;
  }

  const correct = (target.meaning_en || '').trim();
  const seen = new Set([correct.toLowerCase()]);
  const distractors = [];
  for (const other of others) {
    const opt = (other.meaning_en || '').trim();
    if (opt && !seen.has(opt.toLowerCase())) {
      seen.add(opt.toLowerCase());
      distractors.push(opt);
    }
    if (distractors.length === 3) break;
  }
  return distractors.length === 3 ? shuffle([correct, ...distractors]) : null;
}

export function buildLocalTestQuestions({ words, lessonNumber, count = 5, wordIds, forceMode }) {
  if (!Array.isArray(words) || words.length < 4) return [];
  let pool;
  if (wordIds?.length) {
    const idSet = new Set(wordIds);
    pool = words.filter((w) => idSet.has(w.word_id));
  } else if (lessonNumber !== null && lessonNumber !== undefined) {
    pool = words.filter((w) => w.lesson_number === lessonNumber);
  } else {
    pool = [...words];
  }
  const shuffled = shuffle(pool);
  const selected = count === 0 ? shuffled : shuffled.slice(0, count);
  return selected
    .map((word, idx) => {
      const mode = forceMode || (idx % 2 === 0 ? 'choose' : 'meaning');
      const options = buildMcqOptions(word, mode, words);
      if (!options) return null;
      return {
        word_id: word.word_id,
        mode,
        difficulty: word.difficulty,
        lesson_number: word.lesson_number,
        lesson_title: word.lesson_title,
        speech_text: word.word,
        hint_meaning_ta: word.meaning_ta,
        options,
        word_obj: word,
      };
    })
    .filter(Boolean);
}

export function gradeLocalTestQuestion({ question, selectedAnswer, allWords }) {
  const word = question.word_obj;
  const selected = (selectedAnswer || '').trim();
  let isCorrect;
  let correctAnswer;
  if (question.mode === 'choose') {
    const validSyns = (word.synonyms || []).map((s) => (s || '').trim()).filter(Boolean);
    correctAnswer = primarySynonym(word);
    isCorrect = Boolean(selected) && validSyns.some((s) => s.toLowerCase() === selected.toLowerCase());
  } else {
    correctAnswer = (word.meaning_en || '').trim();
    isCorrect = Boolean(selected) && selected.toLowerCase() === correctAnswer.toLowerCase();
  }
  return {
    word_id: word.word_id,
    mode: question.mode,
    word: word.word,
    lesson_number: word.lesson_number,
    lesson_title: word.lesson_title,
    selected_answer: selected,
    correct_answer: correctAnswer,
    is_correct: isCorrect,
    meaning_en: word.meaning_en,
    meaning_ta: word.meaning_ta,
    synonyms: word.synonyms || [],
    example_sentence: word.example_sentence,
    example_sentence_ta: word.example_sentence_ta,
    selected_option_note:
      isCorrect || !selected
        ? null
        : lookupWrongOptionNote({ allWords, mode: question.mode, selected, targetWordId: word.word_id }),
  };
}

export function buildLocalMatchRound({ words, lessonNumber, excludeIds = [] }) {
  if (!Array.isArray(words) || words.length < 4) return null;
  let candidates =
    lessonNumber !== null && lessonNumber !== undefined
      ? words.filter((w) => w.lesson_number === lessonNumber)
      : [...words];
  if (candidates.length < 4) candidates = [...words];

  const excluded = new Set(excludeIds);
  const fresh = shuffle(candidates.filter((w) => !excluded.has(w.word_id)));
  const rest = shuffle(candidates.filter((w) => excluded.has(w.word_id)));
  const ordered = [...fresh, ...rest];
  const targetSize = candidates.length >= 5 ? 5 : 4;

  const chosen = [];
  const usedSyns = new Set();
  for (const w of ordered) {
    const syn = primarySynonym(w);
    if (!syn || usedSyns.has(syn.toLowerCase())) continue;
    usedSyns.add(syn.toLowerCase());
    chosen.push(w);
    if (chosen.length === targetSize) break;
  }
  if (chosen.length < 4) return null;

  return {
    words: chosen.map((w) => ({
      id: w.word_id,
      word: w.word,
      lesson_number: w.lesson_number,
      hint_meaning_ta: w.meaning_ta,
      word_obj: w,
    })),
    synonyms: shuffle(chosen.map((w) => ({ synonym: primarySynonym(w) }))),
  };
}

export function buildLocalSpellingSet({ words, lessonNumber, count = 5, excludeIds = [] }) {
  if (!Array.isArray(words) || words.length === 0) return [];
  const pool =
    lessonNumber !== null && lessonNumber !== undefined
      ? words.filter((w) => w.lesson_number === lessonNumber)
      : [...words];
  const candidates = pool.length > 0 ? pool : [...words];
  const excluded = new Set(excludeIds);
  const fresh = shuffle(candidates.filter((w) => !excluded.has(w.word_id)));
  const rest = shuffle(candidates.filter((w) => excluded.has(w.word_id)));
  return [...fresh, ...rest].slice(0, count).map((w) => {
    const primary = primarySynonym(w);
    const hint = formatPhraseHint(primary);
    return {
      word_id: w.word_id,
      difficulty: w.difficulty,
      lesson_number: w.lesson_number,
      lesson_title: w.lesson_title,
      speech_text: w.word,
      question_word: w.word,
      hint_meaning_ta: w.meaning_ta,
      letter_count: hint.letterCount,
      first_letter: primary ? primary[0] : null,
      hint_word_count: hint.wordCount,
      hint_pattern: hint.pattern,
      speech_sentence: w.example_sentence,
      word_obj: w,
    };
  });
}

export function checkLocalSynonymAnswer(wordObj, rawAnswer) {
  const submitted = (rawAnswer || '').trim();
  const validSyns = (wordObj?.synonyms || []).map((s) => (s || '').trim()).filter(Boolean);
  const primary = primarySynonym(wordObj);
  const validLower = new Set((validSyns.length > 0 ? validSyns : [primary]).map((s) => s.toLowerCase()));
  const isCorrect = Boolean(submitted) && validLower.has(submitted.toLowerCase());
  return {
    is_correct: isCorrect,
    submitted_answer: submitted,
    expected_word: isCorrect ? wordObj.word : null,
    expected_synonym: isCorrect ? primary : null,
    lesson_number: wordObj.lesson_number,
    lesson_title: wordObj.lesson_title,
    meaning_en: isCorrect ? wordObj.meaning_en : null,
    meaning_ta: isCorrect ? wordObj.meaning_ta : null,
    synonyms: isCorrect ? validSyns : [],
    example_sentence: isCorrect ? wordObj.example_sentence : null,
    example_sentence_ta: isCorrect ? wordObj.example_sentence_ta : null,
    message: isCorrect
      ? 'Correct! That is a right synonym.'
      : 'Not quite right. Try another synonym or use Hint / Show answer.',
  };
}

export function revealLocalSynonymAnswer(wordObj, rawAnswer) {
  const validSyns = (wordObj?.synonyms || []).map((s) => (s || '').trim()).filter(Boolean);
  const primary = primarySynonym(wordObj);
  const synDisplay = validSyns.length > 0 ? validSyns.join(', ') : primary;
  return {
    is_correct: false,
    submitted_answer: (rawAnswer || '').trim(),
    expected_word: wordObj.word,
    expected_synonym: primary,
    lesson_number: wordObj.lesson_number,
    lesson_title: wordObj.lesson_title,
    meaning_en: wordObj.meaning_en,
    meaning_ta: wordObj.meaning_ta,
    synonyms: validSyns,
    example_sentence: wordObj.example_sentence,
    example_sentence_ta: wordObj.example_sentence_ta,
    message: `Accepted synonym(s): ${synDisplay}`,
  };
}
