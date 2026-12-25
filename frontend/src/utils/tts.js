/** Browser Text-to-Speech helper using the Web Speech API. */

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
    // Ignore browser speech synthesis cancellation errors.
  }
}

export function speakText(text, { slow = false } = {}) {
  if (!text || !canSpeak()) return false;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(String(text));
    utterance.lang = 'en-IN';
    utterance.rate = slow ? 0.65 : 0.92;
    utterance.pitch = 1;
    const voices = window.speechSynthesis.getVoices?.() || [];
    const preferred =
      voices.find((v) => v.lang?.toLowerCase().startsWith('en-in')) ||
      voices.find((v) => v.lang?.toLowerCase().startsWith('en-gb')) ||
      voices.find((v) => v.lang?.toLowerCase().startsWith('en'));
    if (preferred) utterance.voice = preferred;
    window.speechSynthesis.speak(utterance);
    return true;
  } catch {
    return false;
  }
}
