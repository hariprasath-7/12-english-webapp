/** Zero-latency local grading, progress tracker, and batched background sync for Antonyms (Opposites). */

import { API_BASE, apiFetch } from '../services/apiClient';
import { getToken } from '../services/authStore';

const PROGRESS_KEY = 'padikkalam_antonyms_progress_v1';

let queue = [];
let flushTimer = null;
let flushing = false;
let bound = false;

function bindUnload() {
  if (bound || typeof window === 'undefined') return;
  bound = true;
  window.addEventListener('beforeunload', () => {
    if (queue.length > 0) flushAntonymAttempts({ keepalive: true });
  });
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden' && queue.length > 0) {
      flushAntonymAttempts({ keepalive: true });
    }
  });
}

export function enqueueAntonymAttempt(item) {
  bindUnload();
  queue.push(item);
  if (flushTimer) clearTimeout(flushTimer);
  flushTimer = setTimeout(() => {
    flushAntonymAttempts();
  }, 1500);
}

export async function flushAntonymAttempts({ keepalive = false } = {}) {
  if (flushTimer) {
    clearTimeout(flushTimer);
    flushTimer = null;
  }
  if (queue.length === 0 || (flushing && !keepalive)) return;

  const batch = queue.splice(0, 200);
  if (keepalive && typeof fetch === 'function') {
    const token = getToken();
    try {
      await fetch(`${API_BASE}/api/v1/antonyms/attempts/batch`, {
        method: 'POST',
        keepalive: true,
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
        },
        body: JSON.stringify({ attempts: batch }),
      });
    } catch {
      // Best-effort flush on tab close.
    }
    return;
  }

  flushing = true;
  try {
    await apiFetch('/antonyms/attempts/batch', {
      method: 'POST',
      body: { attempts: batch },
    });
  } catch {
    if (queue.length < 200) {
      queue = [...batch, ...queue].slice(0, 200);
    }
  } finally {
    flushing = false;
  }
}

export function readAntonymProgress() {
  if (typeof window === 'undefined') return { lastActivity: null, sets: {} };
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return { lastActivity: null, sets: {} };
    const parsed = JSON.parse(raw);
    return {
      lastActivity: parsed?.lastActivity || null,
      sets: parsed?.sets && typeof parsed.sets === 'object' ? parsed.sets : {},
    };
  } catch {
    return { lastActivity: null, sets: {} };
  }
}

function writeAntonymProgress(data) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota/private-mode errors.
  }
}

export function clearAntonymProgress() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function recordAntonymActivity({ setNumber, type }) {
  const data = readAntonymProgress();
  data.lastActivity = { setNumber: setNumber ?? null, type, updatedAt: Date.now() };
  writeAntonymProgress(data);
  return data;
}

export function markAntonymSetActivityDone(setNumber, activity) {
  if (!['study', 'match', 'test'].includes(activity) || !setNumber) return null;
  const data = readAntonymProgress();
  const key = String(setNumber);
  data.sets[key] = { ...(data.sets[key] || {}), [`${activity}Done`]: true };
  writeAntonymProgress(data);
  return data.sets[key];
}

function shuffle(arr) {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function isCorrectOpposite(wordObj, rawAnswer) {
  const needle = (rawAnswer || '').trim().toLowerCase();
  if (!needle) return false;
  const valid = new Set((wordObj?.antonyms || []).map((a) => (a || '').trim().toLowerCase()).filter(Boolean));
  if (wordObj?.antonym_display) valid.add(wordObj.antonym_display.trim().toLowerCase());
  return valid.has(needle);
}

export function buildAntonymMcqQuestions({ allWords, setWords }) {
  if (!Array.isArray(setWords) || setWords.length === 0) return [];
  const targetList = setWords;
  return shuffle(targetList).map((target) => {
    const correctDisplay = target.antonym_display || (target.antonyms || [])[0] || '';
    const sameSetOthers = shuffle(targetList.filter((w) => w.antonym_id !== target.antonym_id));
    const otherSetOthers = shuffle((allWords || []).filter((w) => w.set_number !== target.set_number));
    const pool = [...sameSetOthers, ...otherSetOthers];

    const seen = new Set([correctDisplay.toLowerCase(), target.word.toLowerCase()]);
    (target.antonyms || []).forEach((a) => seen.add((a || '').trim().toLowerCase()));

    const distractors = [];
    for (const other of pool) {
      const opt = other.antonym_display || (other.antonyms || [])[0] || '';
      if (opt && !seen.has(opt.toLowerCase())) {
        seen.add(opt.toLowerCase());
        distractors.push(opt);
      }
      if (distractors.length === 3) break;
    }

    return {
      antonym_id: target.antonym_id,
      word: target.word,
      correct_answer: correctDisplay,
      options: shuffle([correctDisplay, ...distractors]),
      hint_meaning_ta: target.meaning_ta || '',
      word_obj: target,
    };
  });
}

export function buildAntonymMatchRound(setWords) {
  if (!Array.isArray(setWords) || setWords.length < 2) return null;
  const chosen = [];
  const usedDisplay = new Set();
  for (const w of shuffle(setWords)) {
    const display = w.antonym_display || (w.antonyms || [])[0] || '';
    if (!display || usedDisplay.has(display.toLowerCase())) continue;
    usedDisplay.add(display.toLowerCase());
    chosen.push(w);
  }
  if (chosen.length < 2) return null;
  return {
    words: chosen.map((w) => ({
      id: w.antonym_id,
      word: w.word,
      hint_meaning_ta: w.meaning_ta || '',
      lesson_number: w.lesson_number,
      word_obj: w,
    })),
    opposites: shuffle(chosen.map((w) => ({ opposite: w.antonym_display || (w.antonyms || [])[0] || '' }))),
  };
}

export function gradeAntonymQuestion({ question, selectedAnswer, allWords }) {
  const isCorrect = isCorrectOpposite(question.word_obj, selectedAnswer);
  let selectedNote = null;
  if (!isCorrect && selectedAnswer) {
    const needle = selectedAnswer.trim().toLowerCase();
    const owner = (allWords || []).find(
      (w) =>
        w.antonym_id !== question.antonym_id &&
        ((w.antonym_display || '').trim().toLowerCase() === needle ||
          (w.antonyms || []).some((a) => (a || '').trim().toLowerCase() === needle)),
    );
    if (owner) {
      selectedNote = `"${selectedAnswer}" is the opposite of ${owner.word}${owner.meaning_ta ? ` (${owner.meaning_ta})` : ''}.`;
    }
  }
  return {
    antonym_id: question.antonym_id,
    word: question.word,
    selected_answer: selectedAnswer,
    correct_answer: question.correct_answer,
    is_correct: isCorrect,
    selected_option_note: selectedNote,
    word_obj: question.word_obj,
  };
}
