/** Zero-dependency localStorage tracker for per-unit Study sets, activity checkmarks, and resume state. */

const PROGRESS_KEY = 'padikkalam_study_progress_v1';

function unitKey(lessonNumber) {
  return lessonNumber === null || lessonNumber === undefined ? 'all' : String(lessonNumber);
}

function emptyProgress() {
  return { lastActivity: null, units: {} };
}

export function readStudyProgress() {
  if (typeof window === 'undefined') return emptyProgress();
  try {
    const raw = window.localStorage.getItem(PROGRESS_KEY);
    if (!raw) return emptyProgress();
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return emptyProgress();
    return {
      lastActivity: parsed.lastActivity && typeof parsed.lastActivity === 'object' ? parsed.lastActivity : null,
      units: parsed.units && typeof parsed.units === 'object' ? parsed.units : {},
    };
  } catch {
    return emptyProgress();
  }
}

function writeStudyProgress(data) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(PROGRESS_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota or private-mode errors.
  }
}

export function clearStudyProgress() {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.removeItem(PROGRESS_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function recordLastActivity({ lessonNumber = null, title = '', type = 'study' }) {
  const data = readStudyProgress();
  data.lastActivity = {
    lessonNumber: lessonNumber ?? null,
    title: title || (lessonNumber ? `Unit ${lessonNumber}` : 'All Units'),
    type,
    updatedAt: Date.now(),
  };
  writeStudyProgress(data);
  return data;
}

export function markStudySetDone(lessonNumber, setIdx, totalSets) {
  const data = readStudyProgress();
  const key = unitKey(lessonNumber);
  const existing = data.units[key] || {};
  const doneSet = new Set(Array.isArray(existing.studySetsDone) ? existing.studySetsDone : []);
  doneSet.add(setIdx);
  const sorted = [...doneSet].filter((i) => Number.isInteger(i) && i >= 0).sort((a, b) => a - b);
  data.units[key] = {
    ...existing,
    studySetsDone: sorted,
    studyAllDone: totalSets > 0 && sorted.length >= totalSets,
  };
  writeStudyProgress(data);
  return data.units[key];
}

export function markUnitActivityDone(lessonNumber, activity) {
  if (!['match', 'test', 'type'].includes(activity)) return null;
  const data = readStudyProgress();
  const key = unitKey(lessonNumber);
  const existing = data.units[key] || {};
  data.units[key] = {
    ...existing,
    [`${activity}Done`]: true,
  };
  writeStudyProgress(data);
  return data.units[key];
}

export function getUnitProgress(progress, lessonNumber) {
  const key = unitKey(lessonNumber);
  const unit = progress?.units?.[key] || {};
  return {
    studySetsDone: Array.isArray(unit.studySetsDone) ? unit.studySetsDone : [],
    studyAllDone: Boolean(unit.studyAllDone),
    matchDone: Boolean(unit.matchDone),
    testDone: Boolean(unit.testDone),
    typeDone: Boolean(unit.typeDone),
  };
}

export function getFirstUnfinishedSet(lessonNumber, totalSets) {
  if (!totalSets || totalSets <= 1) return 0;
  const { studySetsDone } = getUnitProgress(readStudyProgress(), lessonNumber);
  const done = new Set(studySetsDone);
  for (let i = 0; i < totalSets; i += 1) {
    if (!done.has(i)) return i;
  }
  return 0;
}

/**
 * Formats a synonym (single word or multi-word PDF phrase) into a beginner-friendly blank pattern.
 * Examples:
 * - "rare" -> { wordCount: 1, letterCount: 4, pattern: "r___", label: "4 letters: r___" }
 * - "sell things loudly" -> { wordCount: 3, letterCount: 16, pattern: "s___ t_____ l_____", label: "3 words: s___ t_____ l_____" }
 * - "raise one's shoulders" -> { wordCount: 3, letterCount: 18, pattern: "r____ o__'_ s________", label: "3 words: r____ o__'_ s________" }
 */
export function formatPhraseHint(text) {
  const cleaned = (text || '').trim().replace(/\s+/g, ' ');
  if (!cleaned) return { wordCount: 0, letterCount: 0, pattern: '', label: '' };
  const words = cleaned.split(' ');
  const maskedWords = words.map((word) => {
    let revealedFirst = false;
    return word
      .split('')
      .map((ch) => {
        if (!/[A-Za-z0-9]/.test(ch)) return ch;
        if (!revealedFirst) {
          revealedFirst = true;
          return ch;
        }
        return '_';
      })
      .join('');
  });
  const pattern = maskedWords.join(' ');
  const letterCount = (cleaned.match(/[A-Za-z0-9]/g) || []).length;
  const wordCount = words.length;
  const prefix = wordCount > 1 ? `${wordCount} words` : `${letterCount} letters`;
  return {
    wordCount,
    letterCount,
    pattern,
    label: `${prefix}: ${pattern}`,
  };
}
