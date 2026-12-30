/**
 * Universal cross-device TTS player for Padikkalam 12 (Android, iPhone/iOS, Mac, Windows/Linux).
 *
 * Primary engine: Single reusable HTML5 <audio> element (playsInline, hardware decoder, volume=1.0)
 *   - Immune to Android Chrome Web Audio 24 kHz mono bugs & gainNode clipping.
 *   - Immune to iOS Safari AudioContext suspension & silent-playback bugs.
 *   - Tier 1: In-memory Blob URL cache (1-5 ms instant replay, LRU 250 clips).
 *   - Tier 2: Browser Cache API ('padikkalam-audio-v1') for instant repeat visits & offline use.
 *   - Tier 3: Direct streaming MP3 URL via <audio src={url}> if Blob fetch fails or times out.
 *   - Tier 4: Fixed browser SpeechSynthesis fallback (no cancel()+resume() Android silent bug!).
 */

import audioManifest from './audioManifest.json';

const SPEED_STORAGE_KEY = 'padikkalam_tts_speed_v2';
const VOICE_STORAGE_KEY = 'padikkalam_tts_voice_v2';
const AUTOPLAY_STORAGE_KEY = 'padikkalam_tts_autoplay_v2';
const CACHE_NAME = 'padikkalam-audio-v1';
const FETCH_TIMEOUT_MS = 6000;
const MAX_BLOB_CACHE = 300;
const MAX_CONCURRENT_PRELOADS = 4;
const MAX_PRELOAD_QUEUE = 40;

// Minimal valid silent WAV (44 bytes + 2 bytes silence) used strictly once to unlock mobile <audio>
const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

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

// Single reusable HTML5 <audio> element (keeps mobile user-gesture unlock across tracks!)
let sharedAudioEl = null;
let audioUnlocked = false;
let playRequestId = 0;
let activeResolve = null;
let synthDelayTimer = null;
let lastEngine = '';
let lastError = '';

// Blob URL cache: url -> { objectUrl, blobUrl? } (LRU)
const blobCache = new Map();
const inFlight = new Map(); // url -> Promise<string | null>

// Concurrency-limited preload queue
const preloadQueue = [];
let activePreloads = 0;

// Truthful UI state: { status: 'idle' | 'loading' | 'playing', text, source, warning, error }
let audioState = { status: 'idle', text: '', source: '', warning: '', error: '' };
const stateListeners = new Set();

function notifyState(status, text = '', extra = {}) {
  audioState = {
    status,
    text: status === 'idle' ? '' : text,
    source: extra.source ?? '',
    warning: extra.warning ?? '',
    error: extra.error ?? '',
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

export function getLastPlaybackDiagnostic() {
  return { engine: lastEngine || getAudioEngineLabel(), error: lastError };
}

function getSharedAudioElement() {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  if (!sharedAudioEl) {
    try {
      const el = new Audio();
      el.preload = 'auto';
      el.volume = 1.0;
      el.setAttribute('playsinline', '');
      el.setAttribute('webkit-playsinline', '');
      el.playsInline = true;
      sharedAudioEl = el;
    } catch {
      return null;
    }
  }
  return sharedAudioEl;
}

function clearAudioHandlers(el) {
  if (!el) return;
  el.onended = null;
  el.onerror = null;
  el.onplaying = null;
  el.oncanplay = null;
}

function settleActivePromise(finished = false) {
  if (activeResolve) {
    const resolve = activeResolve;
    activeResolve = null;
    resolve(finished);
  }
}

function clearSynthDelay() {
  if (synthDelayTimer) {
    clearTimeout(synthDelayTimer);
    synthDelayTimer = null;
  }
}

function describeMediaError(el) {
  const code = el?.error?.code;
  if (code === 1) return 'ABORTED (1)';
  if (code === 2) return 'NETWORK (2)';
  if (code === 3) return 'DECODE (3)';
  if (code === 4) return 'UNSUPPORTED (4)';
  return code ? `MEDIA (${code})` : '';
}

function getPlatformHint() {
  if (typeof navigator === 'undefined') return '';
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return 'Check iPhone ring/silent switch & media volume.';
  if (/Android/i.test(ua)) return 'Check Android media volume & tap speaker again.';
  return 'Check device volume & browser site sound permission.';
}

export function getAudioEngineLabel() {
  if (typeof window === 'undefined') return 'Unavailable';
  if (lastEngine) return lastEngine;
  if (typeof Audio !== 'undefined') return 'HTML5 MP3';
  if (canSpeak()) return 'Browser TTS';
  return 'Unavailable';
}

/**
 * Synchronously unlock the reusable HTML5 <audio> element on a user gesture.
 * Never steals focus from an active clip that is already playing.
 */
export function unlockAudio() {
  if (typeof window === 'undefined') return;
  const el = getSharedAudioElement();
  if (el && !audioUnlocked && el.paused && !el.src) {
    audioUnlocked = true;
    try {
      el.src = SILENT_WAV_DATA_URI;
      el.volume = 1.0;
      const p = el.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          // Clear silent clip only if no real audio replaced it
          if (el.src === SILENT_WAV_DATA_URI) {
            el.pause();
            el.removeAttribute('src');
          }
        }).catch(() => {
          audioUnlocked = false;
        });
      }
    } catch {
      audioUnlocked = false;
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
  clearSynthDelay();
  const el = sharedAudioEl;
  if (el) {
    try {
      clearAudioHandlers(el);
      el.pause();
    } catch {
      // Ignore HTML5 pause errors.
    }
  }
  if (canSpeak()) {
    try {
      if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
        window.speechSynthesis.cancel();
      }
    } catch {
      // Ignore cancellation errors.
    }
  }
  notifyState('idle');
  settleActivePromise(false);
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
    const opts =
      seg.lang && String(seg.lang).toLowerCase().startsWith('ta')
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
  const english = voices.filter((v) => v.lang?.toLowerCase().startsWith('en'));
  if (english.length > 0) return [...english].sort((a, b) => voiceScore(b) - voiceScore(a))[0];
  return null;
}

function getClipUrl(text, lang = 'en', voiceId) {
  if (typeof text !== 'string') return null;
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

function setBlobCached(url, objectUrl) {
  if (blobCache.has(url)) blobCache.delete(url);
  blobCache.set(url, objectUrl);
  if (blobCache.size > MAX_BLOB_CACHE) {
    const oldestKey = blobCache.keys().next().value;
    const oldObjUrl = blobCache.get(oldestKey);
    blobCache.delete(oldestKey);
    if (oldObjUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      try {
        URL.revokeObjectURL(oldObjUrl);
      } catch {
        // Ignore revoke errors.
      }
    }
  }
}

async function fetchBlobUrlWithCache(url, timeoutMs = FETCH_TIMEOUT_MS) {
  if (blobCache.has(url)) {
    const hit = blobCache.get(url);
    blobCache.delete(url);
    blobCache.set(url, hit);
    return hit;
  }
  if (inFlight.has(url)) return inFlight.get(url);
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return null;

  const task = (async () => {
    try {
      // Tier 2: Browser Cache API (instant offline / repeat visit)
      if (typeof caches !== 'undefined') {
        try {
          const cache = await caches.open(CACHE_NAME);
          const cached = await cache.match(url);
          if (cached) {
            const blob = await cached.blob();
            if (blob && blob.size > 0) {
              const objUrl = URL.createObjectURL(blob);
              setBlobCached(url, objUrl);
              return objUrl;
            }
          }
        } catch {
          // Ignore cache API errors (private browsing, storage quota).
        }
      }

      // Network fetch with timeout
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
        const blob = await res.blob();
        if (!blob || blob.size === 0) return null;
        const objUrl = URL.createObjectURL(blob);
        setBlobCached(url, objUrl);
        return objUrl;
      } finally {
        if (timer) clearTimeout(timer);
      }
    } catch {
      return null;
    } finally {
      inFlight.delete(url);
    }
  })();

  inFlight.set(url, task);
  return task;
}

/**
 * Play an MP3 URL (Blob URL or direct HTTPS URL) on the single reusable HTML5 <audio> element.
 */
function playHtml5Src(src, rate, labelText, reqId, engineTag, onFail) {
  const el = getSharedAudioElement();
  if (!el || reqId !== playRequestId) {
    onFail?.('NO_AUDIO_EL');
    return false;
  }

  let settled = false;
  const finishFail = (errLabel) => {
    if (settled) return;
    settled = true;
    clearAudioHandlers(el);
    if (reqId === playRequestId) {
      lastError = errLabel || '';
      onFail?.(errLabel);
    }
  };

  try {
    clearAudioHandlers(el);
    el.pause();
    el.src = src;
    el.volume = 1.0;
    el.muted = false;
    el.defaultPlaybackRate = rate;
    el.playbackRate = rate;
    try {
      el.currentTime = 0;
    } catch {
      // Some mobile browsers throw before metadata loads.
    }

    el.onplaying = () => {
      if (reqId === playRequestId) {
        lastEngine = engineTag;
        lastError = '';
        notifyState('playing', labelText, { source: engineTag });
      }
    };
    el.onended = () => {
      if (settled) return;
      settled = true;
      clearAudioHandlers(el);
      if (reqId === playRequestId) {
        lastEngine = engineTag;
        lastError = '';
        notifyState('idle');
        settleActivePromise(true);
      }
    };
    el.onerror = () => {
      const codeLabel = describeMediaError(el) || 'MEDIA_ERR';
      finishFail(codeLabel);
    };

    lastEngine = engineTag;
    notifyState('playing', labelText, { source: engineTag });
    const p = el.play();
    if (p && typeof p.catch === 'function') {
      p.catch((err) => {
        const name = err?.name || 'PLAY_ERR';
        // AbortError occurs harmlessly when user rapidly taps next clip
        if (name === 'AbortError' && reqId !== playRequestId) return;
        finishFail(name === 'NotAllowedError' ? 'BLOCKED' : name);
      });
    }
    return true;
  } catch (err) {
    finishFail(err?.name || 'THROW');
    return false;
  }
}

/**
 * Fixed cross-device Browser SpeechSynthesis fallback.
 *
 * CRITICAL ANDROID FIX:
 * Chromium Android fires `onstart` silently (shows "Playing..." with ZERO sound!) if you call
 * `speechSynthesis.cancel()` when idle immediately followed by `resume()` + `speak()`.
 * So we ONLY call `cancel()` when an utterance is actually speaking/pending, and wait 60ms
 * in that case before speaking the new utterance.
 */
function fallbackBrowserSpeak(text, { speed, slow = false, lang = 'en' } = {}, reqId) {
  if (!text || !canSpeak()) {
    const warn = isTamilLang(lang) ? 'No Tamil voice on this device.' : 'Voice unavailable on this device.';
    lastError = 'NO_TTS';
    if (reqId === playRequestId) {
      notifyState('idle', '', { warning: warn, error: 'NO_TTS' });
      settleActivePromise(false);
    }
    return false;
  }

  const startUtterance = () => {
    if (reqId !== playRequestId) return;
    try {
      const chosenId = slow ? 'slow' : speed || getSavedVoiceSpeed();
      const speedObj = VOICE_SPEEDS.find((s) => s.id === chosenId) || VOICE_SPEEDS[1];
      const utterance = new SpeechSynthesisUtterance(String(text));
      utterance.lang = isTamilLang(lang) ? 'ta-IN' : 'en-IN';
      utterance.rate = speedObj.synthRate;
      utterance.pitch = 1;
      utterance.volume = 1;

      const allVoices = window.speechSynthesis.getVoices?.() || [];
      const chosen = pickPreferredBrowserVoice(allVoices, lang);
      const missingVoice =
        allVoices.length > 0 && !chosen && (isTamilLang(lang) || !allVoices.some((v) => v.lang?.toLowerCase().startsWith('en')));
      if (chosen) {
        utterance.voice = chosen;
        utterance.lang = chosen.lang || utterance.lang;
      }

      let safetyTimer = null;
      const finish = (ok = true, errCode = '') => {
        if (safetyTimer) {
          clearTimeout(safetyTimer);
          safetyTimer = null;
        }
        if (reqId === playRequestId) {
          if (errCode) lastError = errCode;
          notifyState('idle', '', {
            warning: missingVoice
              ? isTamilLang(lang)
                ? 'No Tamil voice pack on this device.'
                : 'No English voice pack on this device.'
              : '',
            error: errCode,
          });
          settleActivePromise(ok);
        }
      };

      utterance.onstart = () => {
        if (reqId === playRequestId) {
          lastEngine = 'Browser TTS';
          lastError = '';
          notifyState('playing', String(text), {
            source: 'browser',
            warning: missingVoice ? (isTamilLang(lang) ? 'No Tamil voice pack on this device.' : 'No English voice pack on this device.') : '',
          });
        }
      };
      utterance.onend = () => finish(true);
      utterance.onerror = (ev) => finish(false, ev?.error || 'TTS_ERR');

      // Safety net: clear stuck 'Playing...' pill if a mobile browser drops onend silently.
      const maxMs = Math.min(12000, Math.max(3500, String(text).length * 140));
      safetyTimer = setTimeout(() => finish(false, 'TTS_TIMEOUT'), maxMs);

      lastEngine = 'Browser TTS';
      notifyState('playing', String(text), {
        source: 'browser',
        warning: missingVoice ? (isTamilLang(lang) ? 'No Tamil voice pack on this device.' : 'No English voice pack on this device.') : '',
      });
      window.speechSynthesis.speak(utterance);
    } catch {
      lastError = 'TTS_THROW';
      if (reqId === playRequestId) {
        notifyState('idle', '', { warning: getPlatformHint(), error: 'TTS_THROW' });
        settleActivePromise(false);
      }
    }
  };

  try {
    const busy = Boolean(window.speechSynthesis.speaking || window.speechSynthesis.pending);
    if (busy) {
      window.speechSynthesis.cancel();
      clearSynthDelay();
      synthDelayTimer = setTimeout(() => {
        synthDelayTimer = null;
        startUtterance();
      }, 60);
    } else {
      startUtterance();
    }
    return true;
  } catch {
    if (reqId === playRequestId) notifyState('idle');
    return false;
  }
}

export function speakText(text, { speed, slow = false, voiceName, lang = 'en' } = {}) {
  if (!text || typeof window === 'undefined') return false;
  // Stop previous clip first; only run silent WAV unlock if we do NOT have an MP3 clip ready to play right now.
  stopSpeaking();
  const reqId = playRequestId;

  const chosenId = slow ? 'slow' : speed || getSavedVoiceSpeed();
  const speedObj = VOICE_SPEEDS.find((s) => s.id === chosenId) || VOICE_SPEEDS[1];
  const resolvedVoice = voiceName || getSavedVoiceName();
  const clipUrl = getClipUrl(text, lang, resolvedVoice);

  if (clipUrl) {
    audioUnlocked = true;
    warmupVoices();
    // Tier 1 hit: instant Blob URL replay directly inside user gesture (1-5 ms, all devices!)
    if (blobCache.has(clipUrl)) {
      const objUrl = blobCache.get(clipUrl);
      blobCache.delete(clipUrl);
      blobCache.set(clipUrl, objUrl);
      return playHtml5Src(objUrl, speedObj.rate, String(text), reqId, 'HTML5 Blob MP3', (errCode) => {
        if (errCode === 'BLOCKED') {
          notifyState('idle', '', { warning: `Sound blocked — ${getPlatformHint()}`, error: errCode });
          settleActivePromise(false);
          return;
        }
        // If Blob URL became stale/revoked, fall back to direct HTTPS MP3 URL before Browser TTS
        playHtml5Src(clipUrl, speedObj.rate, String(text), reqId, 'HTML5 MP3', (err2) => {
          if (err2 === 'BLOCKED') {
            notifyState('idle', '', { warning: `Sound blocked — ${getPlatformHint()}`, error: err2 });
            settleActivePromise(false);
            return;
          }
          fallbackBrowserSpeak(text, { speed, slow, lang }, reqId);
        });
      });
    }

    // Cache miss: play the direct MP3 URL synchronously inside the user gesture ONCE!
    // (No duplicate background fetch competing with active playback — Service Worker caches it automatically!)
    const playedDirect = playHtml5Src(clipUrl, speedObj.rate, String(text), reqId, 'HTML5 MP3', (errCode) => {
      if (errCode === 'BLOCKED') {
        notifyState('idle', '', { warning: `Sound blocked — ${getPlatformHint()}`, error: errCode });
        settleActivePromise(false);
        return;
      }
      // Network/decode issue on direct MP3 — try Blob cache (offline) or Browser TTS
      fetchBlobUrlWithCache(clipUrl, FETCH_TIMEOUT_MS).then((objUrl) => {
        if (reqId !== playRequestId) return;
        if (objUrl) {
          playHtml5Src(objUrl, speedObj.rate, String(text), reqId, 'HTML5 Blob MP3', () => {
            fallbackBrowserSpeak(text, { speed, slow, lang }, reqId);
          });
        } else {
          fallbackBrowserSpeak(text, { speed, slow, lang }, reqId);
        }
      });
    });

    if (playedDirect) {
      // Warm RAM Blob cache quietly AFTER the stream starts (zero contention on slow networks)
      if (!navigator?.connection?.saveData) {
        setTimeout(() => {
          if (!blobCache.has(clipUrl) && !inFlight.has(clipUrl)) {
            fetchBlobUrlWithCache(clipUrl, 4000).catch(() => {});
          }
        }, 1200);
      }
      return true;
    }
  }

  // No clip URL in manifest - use fixed Browser SpeechSynthesis fallback
  return fallbackBrowserSpeak(text, { speed, slow, lang }, reqId);
}

export function speakTamil(text, opts = {}) {
  return speakText(text, { ...opts, lang: 'ta' });
}

/**
 * Format an acronym for clear letter-by-letter speech (e.g. "IELTS" -> "I, E, L, T, S").
 */
export function formatAcronymForSpeech(acronym) {
  const clean = String(acronym || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  if (!clean) return String(acronym || '').trim();
  return clean.split('').join(', ');
}

/**
 * Speak an acronym clearly — checks neural MP3 manifest FIRST so Android/iOS never hit
 * silent browser SpeechSynthesis when an MP3 clip exists!
 */
export function speakAcronym(acronym, { speed, slow = false, voiceName } = {}) {
  if (!acronym || typeof window === 'undefined') return false;
  const raw = String(acronym).trim();
  const spaced = formatAcronymForSpeech(raw);
  const resolvedVoice = voiceName || getSavedVoiceName();
  const effectiveSpeed = slow ? 'slow' : speed || 'slow';

  if (getClipUrl(spaced, 'en', resolvedVoice)) {
    return speakText(spaced, { speed: effectiveSpeed, slow: slow || speed === 'slow', voiceName: resolvedVoice, lang: 'en' });
  }
  if (getClipUrl(raw, 'en', resolvedVoice)) {
    return speakText(raw, { speed: effectiveSpeed, slow: slow || speed === 'slow', voiceName: resolvedVoice, lang: 'en' });
  }

  stopSpeaking();
  unlockAudio();
  const reqId = playRequestId;
  return fallbackBrowserSpeak(spaced, { speed: effectiveSpeed, slow: slow || speed === 'slow', lang: 'en' }, reqId);
}

/**
 * Plays a clip and resolves with `true` when it finishes naturally, or `false` if cancelled/interrupted.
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
    if (!url || blobCache.has(url) || inFlight.has(url)) continue;
    activePreloads += 1;
    fetchBlobUrlWithCache(url, 3500).finally(() => {
      activePreloads -= 1;
      drainPreloadQueue();
    });
  }
}

/** Gently preload a clip into Blob + Cache API (never blocks active playback). */
export function preloadAudioClip(text, { voiceName, lang = 'en', priority = false } = {}) {
  if (typeof window === 'undefined' || !text || typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return;
  }
  if (navigator?.connection?.saveData) return;
  const url = getClipUrl(text, lang, voiceName || getSavedVoiceName());
  if (!url || blobCache.has(url) || inFlight.has(url)) return;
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
  if (preloadQueue.length > MAX_PRELOAD_QUEUE) preloadQueue.length = MAX_PRELOAD_QUEUE;
  drainPreloadQueue();
}

/** Gently preload a small list of clips (e.g., current card + next card). */
export function preloadAudioBatch(items, { voiceName, priority = false } = {}) {
  if (typeof window === 'undefined' || !Array.isArray(items)) return;
  const resolvedVoice = voiceName || getSavedVoiceName();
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

/** Eagerly preload everything currently visible on screen (highest priority). */
export function preloadAudioPriority(items, { voiceName } = {}) {
  preloadAudioBatch(items, { voiceName, priority: true });
}
