/**
 * Hybrid neural audio + browser SpeechSynthesis helper for Padikkalam 12.
 *
 * Plays pre-generated Indian English (en-IN Neerja / Prabhat) and Tamil (ta-IN Pallavi)
 * MP3 clips from /audio/... (immutable Vercel Edge CDN cache + in-memory Audio cache).
 * Gracefully falls back to browser speechSynthesis for unmapped sentences or offline clips.
 */

import audioManifest from './audioManifest.json';

const SPEED_STORAGE_KEY = 'padikkalam_tts_speed_v2';
const VOICE_STORAGE_KEY = 'padikkalam_tts_voice_v2';
const AUTOPLAY_STORAGE_KEY = 'padikkalam_tts_autoplay_v1';

export const VOICE_SPEEDS = [
  { id: 'slow', label: 'Slow', rate: 0.78, synthRate: 0.72 },
  { id: 'normal', label: 'Normal', rate: 1.0, synthRate: 0.96 },
  { id: 'fast', label: 'Fast', rate: 1.15, synthRate: 1.1 },
];

export const NEURAL_VOICES = [
  { id: 'neerja', label: 'Neerja (Female · IN)', folder: 'en-in-neerja' },
  { id: 'prabhat', label: 'Prabhat (Male · IN)', folder: 'en-in-prabhat' },
];

const TA_FOLDER = 'ta-in-pallavi';

// In-memory LRU map of Audio elements for 0ms repeat playback
const audioCache = new Map();
const MAX_AUDIO_CACHE = 80;
let activeAudio = null;
let speakingText = '';
const speakingListeners = new Set();

function notifySpeaking(nextText) {
  speakingText = nextText || '';
  for (const listener of speakingListeners) {
    try {
      listener(speakingText);
    } catch {
      // Ignore subscriber errors.
    }
  }
}

export function subscribeSpeaking(listener) {
  speakingListeners.add(listener);
  listener(speakingText);
  return () => {
    speakingListeners.delete(listener);
  };
}

export function getSpeakingText() {
  return speakingText;
}

function normKey(text) {
  return String(text || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function getSavedVoiceSpeed() {
  if (typeof window === 'undefined') return 'normal';
  try {
    const val = window.localStorage.getItem(SPEED_STORAGE_KEY);
    if (VOICE_SPEEDS.some((s) => s.id === val)) return val;
  } catch {
    // Ignore storage access errors.
  }
  return 'normal';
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
  if (typeof window === 'undefined') return 'neerja';
  try {
    const val = window.localStorage.getItem(VOICE_STORAGE_KEY);
    if (NEURAL_VOICES.some((v) => v.id === val)) return val;
    return 'neerja';
  } catch {
    return 'neerja';
  }
}

export function setSavedVoiceName(voiceId) {
  if (typeof window === 'undefined') return;
  try {
    if (NEURAL_VOICES.some((v) => v.id === voiceId)) {
      window.localStorage.setItem(VOICE_STORAGE_KEY, voiceId);
    } else {
      window.localStorage.setItem(VOICE_STORAGE_KEY, 'neerja');
    }
  } catch {
    // Ignore storage access errors.
  }
}

export function getSavedAutoPlay() {
  if (typeof window === 'undefined') return true;
  try {
    const val = window.localStorage.getItem(AUTOPLAY_STORAGE_KEY);
    if (val === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function setSavedAutoPlay(enabled) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(AUTOPLAY_STORAGE_KEY, enabled ? 'true' : 'false');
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
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch {
      // Ignore audio pause errors.
    }
    activeAudio = null;
  }
  if (canSpeak()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancellation errors.
    }
  }
  notifySpeaking('');
}

function voiceScore(v) {
  const name = (v?.name || '').toLowerCase();
  const lang = (v?.lang || '').toLowerCase();
  let s = 0;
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

function pickPreferredBrowserVoice(voices, langPrefix = 'en') {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  if (langPrefix === 'ta') {
    return voices.find((v) => v.lang?.toLowerCase().startsWith('ta')) || null;
  }
  const indian = voices.filter((v) => v.lang?.toLowerCase().startsWith('en-in'));
  if (indian.length > 0) return [...indian].sort((a, b) => voiceScore(b) - voiceScore(a))[0];
  return [...voices].sort((a, b) => voiceScore(b) - voiceScore(a))[0];
}

function getClipUrl(text, lang = 'en', voiceId) {
  const key = normKey(text);
  if (!key) return null;
  if (lang === 'ta') {
    const hash = audioManifest?.ta?.[key];
    return hash ? `/audio/${TA_FOLDER}/${hash}.mp3` : null;
  }
  const enKey = normKey(text.replace(/\s*\/\s*/g, ' or '));
  const hash = audioManifest?.en?.[key] || audioManifest?.en?.[enKey];
  if (!hash) return null;
  const chosenVoice = NEURAL_VOICES.find((v) => v.id === voiceId) || NEURAL_VOICES[0];
  return `/audio/${chosenVoice.folder}/${hash}.mp3`;
}

function getOrCreateAudio(url) {
  if (audioCache.has(url)) {
    const existing = audioCache.get(url);
    audioCache.delete(url);
    audioCache.set(url, existing);
    return existing;
  }
  const audio = new Audio(url);
  audio.preload = 'auto';
  if (audioCache.size >= MAX_AUDIO_CACHE) {
    const oldestKey = audioCache.keys().next().value;
    audioCache.delete(oldestKey);
  }
  audioCache.set(url, audio);
  return audio;
}

function fallbackBrowserSpeak(text, { speed, slow = false, lang = 'en' } = {}) {
  if (!text || !canSpeak()) {
    notifySpeaking('');
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const chosenId = slow ? 'slow' : speed || getSavedVoiceSpeed();
    const speedObj = VOICE_SPEEDS.find((s) => s.id === chosenId) || VOICE_SPEEDS[1];
    const utterance = new SpeechSynthesisUtterance(String(text));
    utterance.lang = lang === 'ta' ? 'ta-IN' : 'en-IN';
    utterance.rate = speedObj.synthRate;
    utterance.pitch = 1;
    const allVoices = window.speechSynthesis.getVoices?.() || [];
    const chosen = pickPreferredBrowserVoice(allVoices, lang);
    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang || utterance.lang;
    }
    utterance.onstart = () => notifySpeaking(String(text));
    utterance.onend = () => notifySpeaking('');
    utterance.onerror = () => notifySpeaking('');
    // Small tick avoids Chrome/Android clipping the first syllable right after cancel()
    setTimeout(() => {
      try {
        window.speechSynthesis.speak(utterance);
      } catch {
        notifySpeaking('');
      }
    }, 30);
    return true;
  } catch {
    notifySpeaking('');
    return false;
  }
}

export function speakText(text, { speed, slow = false, voiceName, lang = 'en' } = {}) {
  if (!text || typeof window === 'undefined') return false;
  stopSpeaking();

  const chosenId = slow ? 'slow' : speed || getSavedVoiceSpeed();
  const speedObj = VOICE_SPEEDS.find((s) => s.id === chosenId) || VOICE_SPEEDS[1];
  const resolvedVoice = voiceName || getSavedVoiceName();
  const clipUrl = getClipUrl(text, lang, resolvedVoice);

  if (clipUrl && typeof Audio !== 'undefined') {
    try {
      const audio = getOrCreateAudio(clipUrl);
      activeAudio = audio;
      audio.currentTime = 0;
      audio.playbackRate = speedObj.rate;
      if ('preservesPitch' in audio) audio.preservesPitch = true;
      audio.onended = () => {
        if (activeAudio === audio) {
          activeAudio = null;
          notifySpeaking('');
        }
      };
      audio.onerror = () => {
        if (activeAudio === audio) {
          activeAudio = null;
          fallbackBrowserSpeak(text, { speed, slow, lang });
        }
      };
      notifySpeaking(String(text));
      const playPromise = audio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          if (activeAudio === audio) {
            activeAudio = null;
            fallbackBrowserSpeak(text, { speed, slow, lang });
          }
        });
      }
      return true;
    } catch {
      // Fall through to browser speechSynthesis
    }
  }

  return fallbackBrowserSpeak(text, { speed, slow, lang });
}

export function speakTamil(text, opts = {}) {
  return speakText(text, { ...opts, lang: 'ta' });
}

export function warmupVoices() {
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.getVoices?.();
  } catch {
    // Ignore warmup errors.
  }
}

/** Silently preload a clip URL into browser/memory cache for instant playback. */
export function preloadAudioClip(text, { voiceName, lang = 'en' } = {}) {
  if (typeof window === 'undefined' || typeof Audio === 'undefined' || !text) return;
  const url = getClipUrl(text, lang, voiceName || getSavedVoiceName());
  if (!url) return;
  getOrCreateAudio(url);
}

/** Preload all clips (English + Tamil) for the active set of 5 words in the background. */
export function preloadAudioBatch(items, { voiceName } = {}) {
  if (typeof window === 'undefined' || typeof Audio === 'undefined' || !Array.isArray(items)) return;
  const resolvedVoice = voiceName || getSavedVoiceName();
  for (const item of items) {
    if (!item) continue;
    if (typeof item === 'string') {
      preloadAudioClip(item, { voiceName: resolvedVoice, lang: 'en' });
    } else if (item.text) {
      preloadAudioClip(item.text, { voiceName: resolvedVoice, lang: item.lang || 'en' });
    }
  }
}
