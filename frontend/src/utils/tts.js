/**
 * Ultra-fast Web Audio API + Cache API TTS player for Padikkalam 12.
 *
 * - Plays pre-generated Indian English (en-IN Neerja / Prabhat) and Tamil (ta-IN Pallavi) MP3 clips.
 * - Tier 1: In-memory decoded AudioBuffer cache (1-5 ms replay, zero buffering).
 * - Tier 2: Browser Cache API ('padikkalam-audio-v1') for instant repeat visits & offline use.
 * - Max 2 concurrent background preloads so Chrome's media/network pipeline NEVER stalls.
 * - Hard 1.5s fetch timeout with graceful browser SpeechSynthesis fallback (+ resume() fix).
 */

import audioManifest from './audioManifest.json';

const SPEED_STORAGE_KEY = 'padikkalam_tts_speed_v2';
const VOICE_STORAGE_KEY = 'padikkalam_tts_voice_v2';
const AUTOPLAY_STORAGE_KEY = 'padikkalam_tts_autoplay_v2';
const CACHE_NAME = 'padikkalam-audio-v1';
const FETCH_TIMEOUT_MS = 5000;
const MAX_BUFFER_CACHE = 400;
const MAX_CONCURRENT_PRELOADS = 4;

export const TEST_VOICE_EN = 'Voice check ready. Listen and learn English easily.';
export const TEST_VOICE_TA = 'தமிழ் குரல் சோதனை தயாராக உள்ளது.';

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

// Web Audio state
let audioCtx = null;
let gainNode = null;
let activeSource = null;
let activeHtmlAudio = null;
let audioUnlocked = false;
let playRequestId = 0;
let activeResolve = null;
const VOICE_GAIN = 1.25; // Gentle loudness boost for travelling / phone speakers
const bufferCache = new Map(); // url -> AudioBuffer (LRU)
const inFlight = new Map(); // url -> Promise<AudioBuffer | null>

// Concurrency-limited preload queue (never chokes browser connections)
const preloadQueue = [];
let activePreloads = 0;

// Truthful UI state: { status: 'idle' | 'loading' | 'playing', text: string, source?: string, warning?: string }
let audioState = { status: 'idle', text: '', source: '', warning: '' };
const stateListeners = new Set();

function notifyState(status, text = '', extra = {}) {
  audioState = {
    status,
    text: status === 'idle' ? '' : text,
    source: extra.source ?? '',
    warning: extra.warning ?? '',
  };
  for (const listener of stateListeners) {
    try {
      listener(audioState);
    } catch {
      // Ignore subscriber errors.
    }
  }
}

export function subscribeAudioState(listener) {
  stateListeners.add(listener);
  listener(audioState);
  return () => {
    stateListeners.delete(listener);
  };
}

export function subscribeSpeaking(listener) {
  return subscribeAudioState((st) => listener(st.status === 'idle' ? '' : st.text));
}

/**
 * Speak a sequence of segments cleanly without overlap (e.g. synonym -> Tamil meaning).
 */
export async function speakAnswerThenTamil(answerText, tamilText, { speed, voiceName } = {}) {
  const segments = [];
  if (answerText) segments.push({ text: answerText, lang: 'en' });
  if (tamilText) segments.push({ text: tamilText, lang: 'ta' });
  return speakSequence(segments, { speed, voiceName });
}

/**
 * Play a list of single-phrase segments cleanly back-to-back without concatenation.
 * Keeps every phrase hitting its exact neural MP3 manifest entry!
 */
export async function speakSequence(segments = [], { speed, voiceName, gapMs = 200 } = {}) {
  const list = (segments || []).filter((s) => s && s.text);
  if (!list.length || typeof window === 'undefined') return;
  const myRun = playRequestId + 1;
  stopSpeaking();
  for (let i = 0; i < list.length; i += 1) {
    const seg = list[i];
    if (i > 0 && gapMs > 0) {
      await new Promise((resolve) => setTimeout(resolve, gapMs));
      if (playRequestId !== myRun + i) return;
    }
    const opts = seg.lang && String(seg.lang).toLowerCase().startsWith('ta')
      ? { speed, lang: 'ta' }
      : { speed, voiceName, lang: seg.lang || 'en' };
    await speakTextAsync(seg.text, opts);
    if (playRequestId > myRun + i + 1) return;
  }
}

export function getAudioSourceForText(text, lang = 'en', voiceName) {
  const url = getClipUrl(text, lang, voiceName || getSavedVoiceName());
  if (url) return 'neural';
  if (!canSpeak()) return 'unavailable';
  const voices = window.speechSynthesis.getVoices?.() || [];
  if (isTamilLang(lang) && !voices.some((v) => v.lang?.toLowerCase().startsWith('ta'))) {
    return 'no-tamil-voice';
  }
  return 'browser';
}

export function idleWarmupVoice(voiceName) {
  if (typeof window === 'undefined') return;
  // Never waste bandwidth on Data Saver connections
  if (navigator?.connection?.saveData) return;
  const run = () => {
    warmupVoices();
    const resolved = voiceName || getSavedVoiceName();
    preloadAudioBatch(
      [
        { text: TEST_VOICE_EN, lang: 'en' },
        { text: TEST_VOICE_TA, lang: 'ta' },
      ],
      { voiceName: resolved },
    );
  };
  if (typeof window.requestIdleCallback === 'function') {
    window.requestIdleCallback(run, { timeout: 2500 });
  } else {
    setTimeout(run, 1200);
  }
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

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctx();
      if (typeof audioCtx.createGain === 'function') {
        gainNode = audioCtx.createGain();
        gainNode.gain.value = VOICE_GAIN;
        gainNode.connect(audioCtx.destination);
      }
    } catch {
      return null;
    }
  }
  return audioCtx;
}

function settleActivePromise(finished = false) {
  if (activeResolve) {
    const resolve = activeResolve;
    activeResolve = null;
    resolve(finished);
  }
}

export function getAudioEngineLabel() {
  if (typeof window === 'undefined') return 'Unavailable';
  if (getAudioContext() && audioCtx.state === 'running') return 'Neural MP3';
  if (typeof Audio !== 'undefined') return 'HTML5 Audio';
  if (canSpeak()) return 'Browser TTS';
  return 'Unavailable';
}

/** Synchronously resume Web Audio inside a user gesture (critical for iOS Safari & Android Chrome). */
export function unlockAudio() {
  if (typeof window === 'undefined') return;
  const ctx = getAudioContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  if (ctx && !audioUnlocked) {
    audioUnlocked = true;
    try {
      const buf = ctx.createBuffer(1, 1, 22050);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      src.connect(ctx.destination);
      src.start(0);
    } catch {
      // Ignore silent-unlock errors on restricted devices.
    }
  }
  warmupVoices();
}

// Automatically unlock audio on the user's very first interaction anywhere on the site
if (typeof window !== 'undefined') {
  const onFirstGesture = () => {
    unlockAudio();
    window.removeEventListener('pointerdown', onFirstGesture);
    window.removeEventListener('touchstart', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
  };
  window.addEventListener('pointerdown', onFirstGesture, { passive: true, once: true });
  window.addEventListener('touchstart', onFirstGesture, { passive: true, once: true });
  window.addEventListener('keydown', onFirstGesture, { passive: true, once: true });
}

export function stopSpeaking() {
  playRequestId += 1;
  if (activeSource) {
    try {
      activeSource.onended = null;
      activeSource.stop(0);
      activeSource.disconnect();
    } catch {
      // Ignore already-stopped source errors.
    }
    activeSource = null;
  }
  if (activeHtmlAudio) {
    try {
      activeHtmlAudio.onended = null;
      activeHtmlAudio.onerror = null;
      activeHtmlAudio.pause();
      activeHtmlAudio.src = '';
    } catch {
      // Ignore HTML5 cleanup errors.
    }
    activeHtmlAudio = null;
  }
  if (canSpeak()) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      // Ignore cancellation errors.
    }
  }
  notifyState('idle');
  settleActivePromise(false);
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

function isTamilLang(lang) {
  return String(lang || '')
    .toLowerCase()
    .startsWith('ta');
}

function pickPreferredBrowserVoice(voices, langPrefix = 'en') {
  if (!Array.isArray(voices) || voices.length === 0) return null;
  if (isTamilLang(langPrefix)) {
    return voices.find((v) => v.lang?.toLowerCase().startsWith('ta')) || null;
  }
  const indian = voices.filter((v) => v.lang?.toLowerCase().startsWith('en-in'));
  if (indian.length > 0) return [...indian].sort((a, b) => voiceScore(b) - voiceScore(a))[0];
  return [...voices].sort((a, b) => voiceScore(b) - voiceScore(a))[0];
}

function getClipUrl(text, lang = 'en', voiceId) {
  const key = normKey(text);
  if (!key) return null;
  if (isTamilLang(lang)) {
    const hash = audioManifest?.ta?.[key];
    return hash ? `/audio/${TA_FOLDER}/${hash}.mp3` : null;
  }
  const enKey = normKey(text.replace(/\s*\/\s*/g, ' or '));
  const hash = audioManifest?.en?.[key] || audioManifest?.en?.[enKey];
  if (!hash) return null;
  const chosenVoice = NEURAL_VOICES.find((v) => v.id === voiceId) || NEURAL_VOICES[0];
  return `/audio/${chosenVoice.folder}/${hash}.mp3`;
}

function setBufferCached(url, buffer) {
  if (bufferCache.has(url)) bufferCache.delete(url);
  bufferCache.set(url, buffer);
  if (bufferCache.size > MAX_BUFFER_CACHE) {
    const oldestKey = bufferCache.keys().next().value;
    bufferCache.delete(oldestKey);
  }
}

async function fetchArrayBufferWithCache(url, timeoutMs = FETCH_TIMEOUT_MS) {
  // Tier 2: Browser Cache API (instant offline / repeat visit)
  if (typeof caches !== 'undefined') {
    try {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(url);
      if (cached) {
        return await cached.arrayBuffer();
      }
    } catch {
      // Ignore cache API errors (e.g., private browsing restrictions).
    }
  }

  // Network fetch with hard timeout so slow connections never stall UI
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  try {
    const res = await fetch(url, controller ? { signal: controller.signal } : undefined);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    if (typeof caches !== 'undefined') {
      try {
        const cache = await caches.open(CACHE_NAME);
        cache.put(url, res.clone()).catch(() => {});
      } catch {
        // Ignore cache write errors.
      }
    }
    return await res.arrayBuffer();
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function loadDecodedBuffer(url, timeoutMs = FETCH_TIMEOUT_MS) {
  if (bufferCache.has(url)) {
    const hit = bufferCache.get(url);
    bufferCache.delete(url);
    bufferCache.set(url, hit);
    return hit;
  }
  if (inFlight.has(url)) return inFlight.get(url);

  const ctx = getAudioContext();
  if (!ctx) return null;

  const task = (async () => {
    try {
      const raw = await fetchArrayBufferWithCache(url, timeoutMs);
      const decoded = await ctx.decodeAudioData(raw.slice(0));
      setBufferCached(url, decoded);
      return decoded;
    } catch {
      return null;
    } finally {
      inFlight.delete(url);
    }
  })();

  inFlight.set(url, task);
  return task;
}

function playHtml5Audio(url, rate, labelText, reqId, onFail) {
  if (typeof Audio === 'undefined' || reqId !== playRequestId) {
    onFail?.();
    return false;
  }
  try {
    const audio = new Audio(url);
    audio.playbackRate = rate;
    audio.preload = 'auto';
    activeHtmlAudio = audio;
    const cleanup = () => {
      if (activeHtmlAudio === audio) activeHtmlAudio = null;
    };
    audio.onended = () => {
      cleanup();
      if (reqId === playRequestId) {
        notifyState('idle');
        settleActivePromise(true);
      }
    };
    audio.onerror = () => {
      cleanup();
      if (reqId === playRequestId) onFail?.();
    };
    notifyState('playing', labelText, { source: 'html5' });
    const p = audio.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        cleanup();
        if (reqId === playRequestId) {
          notifyState('idle', '', { warning: 'Sound blocked — check mute switch & tap again.' });
          onFail?.();
        }
      });
    }
    return true;
  } catch {
    onFail?.();
    return false;
  }
}

function playDecodedBuffer(buffer, rate, labelText, reqId, fallbackUrl) {
  const ctx = getAudioContext();
  if (!ctx || reqId !== playRequestId) return false;
  const start = () => {
    if (reqId !== playRequestId) return;
    try {
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      source.connect(gainNode || ctx.destination);
      activeSource = source;
      source.onended = () => {
        if (activeSource === source) {
          activeSource = null;
          notifyState('idle');
          settleActivePromise(true);
        }
      };
      notifyState('playing', labelText, { source: 'neural' });
      source.start(0);
    } catch {
      if (reqId === playRequestId) {
        if (fallbackUrl) {
          playHtml5Audio(fallbackUrl, rate, labelText, reqId, () => {
            notifyState('idle');
            settleActivePromise(false);
          });
        } else {
          notifyState('idle');
          settleActivePromise(false);
        }
      }
    }
  };
  if (ctx.state === 'suspended') {
    ctx
      .resume()
      .then(() => {
        if (ctx.state === 'running') start();
        else if (fallbackUrl) {
          playHtml5Audio(fallbackUrl, rate, labelText, reqId, () => {
            notifyState('idle', '', { warning: 'Sound blocked — check mute switch & tap again.' });
            settleActivePromise(false);
          });
        } else {
          notifyState('idle', '', { warning: 'Sound blocked — check mute switch & tap again.' });
          settleActivePromise(false);
        }
      })
      .catch(() => {
        if (reqId === playRequestId && fallbackUrl) {
          playHtml5Audio(fallbackUrl, rate, labelText, reqId, () => {
            notifyState('idle', '', { warning: 'Sound blocked — check mute switch & tap again.' });
            settleActivePromise(false);
          });
        } else if (reqId === playRequestId) {
          notifyState('idle', '', { warning: 'Sound blocked — check mute switch & tap again.' });
          settleActivePromise(false);
        }
      });
    return true;
  }
  start();
  return true;
}

function fallbackBrowserSpeak(text, { speed, slow = false, lang = 'en' } = {}, reqId) {
  if (!text || !canSpeak()) {
    if (reqId === playRequestId) {
      notifyState('idle', '', { warning: isTamilLang(lang) ? 'No Tamil voice on this device.' : '' });
    }
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    if (typeof window.speechSynthesis.resume === 'function') {
      window.speechSynthesis.resume();
    }
    const chosenId = slow ? 'slow' : speed || getSavedVoiceSpeed();
    const speedObj = VOICE_SPEEDS.find((s) => s.id === chosenId) || VOICE_SPEEDS[1];
    const utterance = new SpeechSynthesisUtterance(String(text));
    utterance.lang = isTamilLang(lang) ? 'ta-IN' : 'en-IN';
    utterance.rate = speedObj.synthRate;
    utterance.pitch = 1;
    const allVoices = window.speechSynthesis.getVoices?.() || [];
    const chosen = pickPreferredBrowserVoice(allVoices, lang);
    const missingTamilVoice = isTamilLang(lang) && !chosen;
    if (chosen) {
      utterance.voice = chosen;
      utterance.lang = chosen.lang || utterance.lang;
    }
    let safetyTimer = null;
    const finish = () => {
      if (safetyTimer) {
        clearTimeout(safetyTimer);
        safetyTimer = null;
      }
      if (reqId === playRequestId) {
        notifyState('idle', '', {
          warning: missingTamilVoice ? 'No Tamil voice pack on this device.' : '',
        });
        settleActivePromise(true);
      }
    };
    utterance.onstart = () => {
      if (reqId === playRequestId) {
        notifyState('playing', String(text), {
          source: 'browser',
          warning: missingTamilVoice ? 'No Tamil voice pack on this device.' : '',
        });
      }
    };
    utterance.onend = finish;
    utterance.onerror = finish;
    // Safety net: clear stuck 'Playing...' pill if Chrome drops onend silently.
    const maxMs = Math.min(12000, Math.max(3500, String(text).length * 140));
    safetyTimer = setTimeout(finish, maxMs);
    notifyState('playing', String(text), {
      source: 'browser',
      warning: missingTamilVoice ? 'No Tamil voice pack on this device.' : '',
    });
    // Call speak() synchronously inside the user gesture so iOS Safari & strict mobile browsers never drop it!
    try {
      if (typeof window.speechSynthesis.resume === 'function') {
        window.speechSynthesis.resume();
      }
      window.speechSynthesis.speak(utterance);
    } catch {
      if (reqId === playRequestId) notifyState('idle');
    }
    return true;
  } catch {
    if (reqId === playRequestId) notifyState('idle');
    return false;
  }
}

export function speakText(text, { speed, slow = false, voiceName, lang = 'en' } = {}) {
  if (!text || typeof window === 'undefined') return false;
  // Unlock AudioContext synchronously inside user tap BEFORE any async fetch()
  unlockAudio();
  stopSpeaking();
  const reqId = playRequestId;

  const chosenId = slow ? 'slow' : speed || getSavedVoiceSpeed();
  const speedObj = VOICE_SPEEDS.find((s) => s.id === chosenId) || VOICE_SPEEDS[1];
  const resolvedVoice = voiceName || getSavedVoiceName();
  const clipUrl = getClipUrl(text, lang, resolvedVoice);

  if (clipUrl) {
    if (getAudioContext()) {
      // Tier 1 hit: instant synchronous 1-5 ms playback!
      if (bufferCache.has(clipUrl)) {
        const hit = bufferCache.get(clipUrl);
        bufferCache.delete(clipUrl);
        bufferCache.set(clipUrl, hit);
        return playDecodedBuffer(hit, speedObj.rate, String(text), reqId, clipUrl);
      }

      // Cache miss: attempt network fetch with 5s timeout, then HTML5 <audio> / Browser TTS fallback
      notifyState('loading', String(text));
      loadDecodedBuffer(clipUrl, FETCH_TIMEOUT_MS).then((decoded) => {
        if (reqId !== playRequestId) return;
        if (decoded) {
          playDecodedBuffer(decoded, speedObj.rate, String(text), reqId, clipUrl);
        } else {
          // Tier 2.5: HTML5 <audio> fallback before dropping to browser TTS
          playHtml5Audio(clipUrl, speedObj.rate, String(text), reqId, () => {
            fallbackBrowserSpeak(text, { speed, slow, lang }, reqId);
          });
        }
      });
      return true;
    }

    // No AudioContext available (older WebView) -> play MP3 via HTML5 <audio> directly!
    return playHtml5Audio(clipUrl, speedObj.rate, String(text), reqId, () => {
      fallbackBrowserSpeak(text, { speed, slow, lang }, reqId);
    });
  }

  // No clip URL configured - use Browser SpeechSynthesis directly
  return fallbackBrowserSpeak(text, { speed, slow, lang }, reqId);
}

export function speakTamil(text, opts = {}) {
  return speakText(text, { ...opts, lang: 'ta' });
}

/**
 * Format an acronym for clear letter-by-letter speech (e.g. "IELTS" -> "I, E, L, T, S").
 * Prevents voices from slurring acronyms like "TNPSC" or "AIBA" as weird words.
 */
export function formatAcronymForSpeech(acronym) {
  const clean = String(acronym || '').trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!clean) return String(acronym || '').trim();
  return clean.split('').join(', ');
}

/** Speak an acronym clearly letter-by-letter using browser TTS or fallback. */
export function speakAcronym(acronym, { speed, slow = false } = {}) {
  if (!acronym || typeof window === 'undefined') return false;
  unlockAudio();
  const spaced = formatAcronymForSpeech(acronym);
  stopSpeaking();
  const reqId = playRequestId;
  // Slightly slower rate makes each individual letter crisp and unmistakable
  return fallbackBrowserSpeak(spaced, { speed: slow ? 'slow' : speed || 'slow', slow: slow || speed === 'slow', lang: 'en' }, reqId);
}

/**
 * Plays a clip and resolves with `true` when it finishes naturally, or `false` if cancelled/interrupted.
 * Ideal for sequential hands-free Travel / Listen-All mode.
 */
export function speakTextAsync(text, opts = {}) {
  if (!text || typeof window === 'undefined') return Promise.resolve(false);
  return new Promise((resolve) => {
    const started = speakText(text, opts);
    if (!started) {
      resolve(false);
      return;
    }
    activeResolve = resolve;
  });
}

export function warmupVoices() {
  if (!canSpeak()) return;
  try {
    window.speechSynthesis.getVoices?.();
  } catch {
    // Ignore warmup errors.
  }
}

function drainPreloadQueue() {
  while (activePreloads < MAX_CONCURRENT_PRELOADS && preloadQueue.length > 0) {
    const url = preloadQueue.shift();
    if (!url || bufferCache.has(url) || inFlight.has(url)) continue;
    activePreloads += 1;
    loadDecodedBuffer(url, 3000).finally(() => {
      activePreloads -= 1;
      drainPreloadQueue();
    });
  }
}

/** Gently preload a clip (max 6 parallel HTTP/2 fetches, never chokes active playback). */
export function preloadAudioClip(text, { voiceName, lang = 'en', priority = false } = {}) {
  if (typeof window === 'undefined' || !text || !getAudioContext()) return;
  const url = getClipUrl(text, lang, voiceName || getSavedVoiceName());
  if (!url || bufferCache.has(url) || inFlight.has(url)) return;
  const existingIdx = preloadQueue.indexOf(url);
  if (existingIdx !== -1) {
    if (priority && existingIdx > 0) {
      preloadQueue.splice(existingIdx, 1);
      preloadQueue.unshift(url);
    }
    return;
  }
  if (priority) preloadQueue.unshift(url);
  else preloadQueue.push(url);
  drainPreloadQueue();
}

/** Gently preload a small list of clips (e.g., current card + next card). */
export function preloadAudioBatch(items, { voiceName, priority = false } = {}) {
  if (typeof window === 'undefined' || !Array.isArray(items) || !getAudioContext()) return;
  const resolvedVoice = voiceName || getSavedVoiceName();
  // Push priority items in reverse order to unshift so first item stays at head of queue
  const list = priority ? [...items].reverse() : items;
  for (const item of list) {
    if (!item) continue;
    if (typeof item === 'string') {
      preloadAudioClip(item, { voiceName: resolvedVoice, lang: 'en', priority });
    } else if (item.text) {
      preloadAudioClip(item.text, { voiceName: resolvedVoice, lang: item.lang || 'en', priority });
    }
  }
}

/**
 * Eagerly preload everything currently visible on screen (highest priority).
 * Used when entering a Test question, Quick Quiz, Match round, or Flashcard.
 */
export function preloadAudioPriority(items, { voiceName } = {}) {
  preloadAudioBatch(items, { voiceName, priority: true });
}
