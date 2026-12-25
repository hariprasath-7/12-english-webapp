/** Browser Text-to-Speech helper preferring Indian English (en-IN) voices. */

const SPEED_STORAGE_KEY = 'padikkalam_tts_speed_v1';
const VOICE_STORAGE_KEY = 'padikkalam_tts_voice_v1';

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

export function getSavedVoiceName() {
  if (typeof window === 'undefined') return '';
  try {
    return window.localStorage.getItem(VOICE_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

export function setSavedVoiceName(voiceName) {
  if (typeof window === 'undefined') return;
  try {
    if (voiceName) {
      window.localStorage.setItem(VOICE_STORAGE_KEY, voiceName);
    } else {
      window.localStorage.removeItem(VOICE_STORAGE_KEY);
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

function voiceScore(v) {
  const name = (v?.name || '').toLowerCase();
  const lang = (v?.lang || '').toLowerCase();
  let s = 0;
  // Strictly prioritize Indian English voices first.
  if (lang === 'en-in' || lang.startsWith('en-in')) s += 40;
  if (name.includes('india') || name.includes('neerja') || name.includes('prabhat')) s += 15;
  if (name.includes('heera') || name.includes('ravi') || name.includes('veena') || name.includes('rishi')) s += 10;
  if (name.includes('natural') || name.includes('neural')) s += 6;
  if (name.includes('google')) s += 4;
  if (name.includes('microsoft')) s += 2;
  if (lang.startsWith('en-gb')) s += 2;
  else if (lang.startsWith('en-us')) s += 1;
  return s;
}

export function listEnglishVoices() {
  if (!canSpeak()) return [];
  try {
    const raw = window.speechSynthesis.getVoices?.() || [];
    const english = raw.filter((v) => v.lang?.toLowerCase().startsWith('en'));
    return [...english].sort((a, b) => voiceScore(b) - voiceScore(a));
  } catch {
    return [];
  }
}

function pickPreferredVoice(voices, savedName) {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  if (savedName) {
    const exact = voices.find((v) => v.name === savedName);
    if (exact) return exact;
  }
  const indian = voices.filter((v) => v.lang?.toLowerCase().startsWith('en-in'));
  if (indian.length > 0) {
    return [...indian].sort((a, b) => voiceScore(b) - voiceScore(a))[0];
  }
  return [...voices].sort((a, b) => voiceScore(b) - voiceScore(a))[0];
}

export function speakText(text, { speed, slow = false, voiceName } = {}) {
  if (!text || !canSpeak()) return false;
  try {
    window.speechSynthesis.cancel();
    const chosenId = slow ? 'very_slow' : speed || getSavedVoiceSpeed();
    const speedObj = VOICE_SPEEDS.find((s) => s.id === chosenId) || VOICE_SPEEDS[1];
    const utterance = new SpeechSynthesisUtterance(String(text));
    utterance.lang = 'en-IN';
    utterance.rate = speedObj.rate;
    utterance.pitch = 1;
    const chosenVoice = pickPreferredVoice(listEnglishVoices(), voiceName ?? getSavedVoiceName());
    if (chosenVoice) {
      utterance.voice = chosenVoice;
      utterance.lang = chosenVoice.lang || 'en-IN';
    }
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
