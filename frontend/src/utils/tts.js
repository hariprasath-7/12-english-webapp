/** Browser Text-to-Speech helper tuned for clear, slow beginner pronunciation. */

const SPEED_STORAGE_KEY = 'padikkalam_tts_speed_v1';

export const VOICE_SPEEDS = [
  { id: 'very_slow', label: 'Very Slow', rate: 0.5 },
  { id: 'slow', label: 'Slow', rate: 0.72 },
  { id: 'normal', label: 'Normal', rate: 0.9 },
];

export function getSavedVoiceSpeed() {
  if (typeof window === 'undefined') return 'slow';
  try {
    const val = window.localStorage.getItem(SPEED_STORAGE_KEY);
    if (VOICE_SPEEDS.some((s) => s.id === val)) return val;
  } catch {
    // Ignore storage access errors.
  }
  return 'slow';
}

export function setSavedVoiceSpeed(speedId) {
  if (typeof window === 'undefined') return;
  try {
    if (VOICE_SPEEDS.some((s) => s.id === speedId)) {
      window.localStorage.setItem(SPEED_STORAGE_KEY, speedId);
    }
  } catch {
    // Ignore storage access errors.
  }
}

export function canSpeak() {
  return (
    typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined'
  );
}

export function stopSpeaking() {
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore cancellation errors.
  }
}

function pickClearEnglishVoice(voices) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  const english = voices.filter((v) => v.lang?.toLowerCase().startsWith('en'));
  if (english.length === 0) return null;
  const score = (v) => {
    const name = (v.name || '').toLowerCase();
    const lang = (v.lang || '').toLowerCase();
    let s = 0;
    if (name.includes('natural') || name.includes('neural')) s += 4;
    if (name.includes('google')) s += 3;
    if (name.includes('microsoft')) s += 2;
    if (lang.startsWith('en-in')) s += 3;
    else if (lang.startsWith('en-gb')) s += 2;
    else if (lang.startsWith('en-us')) s += 1;
    return s;
  };
  return [...english].sort((a, b) => score(b) - score(a))[0];
}

export function speakText(text, { speed, slow = false } = {}) {
  if (!text || !canSpeak()) return false;
  try {
    window.speechSynthesis.cancel();
    const chosenId = slow ? 'very_slow' : speed || getSavedVoiceSpeed();
    const speedObj = VOICE_SPEEDS.find((s) => s.id === chosenId) || VOICE_SPEEDS[1];
    const utterance = new SpeechSynthesisUtterance(String(text));
    utterance.lang = 'en-IN';
    utterance.rate = speedObj.rate;
    utterance.pitch = 1;
    const preferred = pickClearEnglishVoice(window.speechSynthesis.getVoices?.() || []);
    if (preferred) utterance.voice = preferred;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
