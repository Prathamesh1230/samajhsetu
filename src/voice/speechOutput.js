/**
 * Step 5 of pipeline: Audio & Browser Text-to-Speech (SpeechSynthesis)
 * Works without paid API keys.
 *
 * Playback order:
 * 1. Pre-recorded audio file (/audio/<lang>/<audioKey>.mp3) if present in public/audio/.
 * 2. Browser SpeechSynthesis (waits for async voiceschanged loading):
 *    - Prefers mr-IN for Marathi and hi-IN for Hindi.
 *    - Speaks slowly and clearly (rate = 0.88).
 *    - Never silently passes a Hindi voice off as Marathi: always returns an honest
 *      on-screen note whenever a fallback voice or text-only mode is used.
 */

let activeAudio = null;

export function isSpeechSynthesisSupported() {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function stopSpeaking() {
  if (activeAudio) {
    try {
      activeAudio.pause();
      activeAudio.currentTime = 0;
    } catch (_e) {}
    activeAudio = null;
  }
  if (isSpeechSynthesisSupported()) {
    window.speechSynthesis.cancel();
  }
}

export function loadVoicesAsync(timeoutMs = 500) {
  if (!isSpeechSynthesisSupported()) return Promise.resolve([]);
  const existing = window.speechSynthesis.getVoices() || [];
  if (existing.length > 0) return Promise.resolve(existing);

  return new Promise((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      window.speechSynthesis.onvoiceschanged = null;
      resolve(window.speechSynthesis.getVoices() || []);
    };
    window.speechSynthesis.onvoiceschanged = finish;
    setTimeout(finish, timeoutMs);
  });
}

export function findBestVoice(voices, language) {
  if (!voices || voices.length === 0) {
    return { voice: null, fallbackUsed: true, reason: 'no-voices-loaded' };
  }

  const target = language === 'hi' ? 'hi' : 'mr';

  // 1. Exact regional match (mr-IN / hi-IN)
  const exact = voices.find((v) =>
    v.lang?.toLowerCase().replace('_', '-').startsWith(`${target}-in`)
  );
  if (exact) return { voice: exact, fallbackUsed: false, reason: null };

  // 2. Language prefix match (mr / hi)
  const loose = voices.find((v) =>
    v.lang?.toLowerCase().startsWith(target)
  );
  if (loose) return { voice: loose, fallbackUsed: false, reason: null };

  // 3. Honest Marathi -> Hindi fallback (never silent)
  if (language === 'mr') {
    const hiVoice = voices.find((v) =>
      v.lang?.toLowerCase().replace('_', '-').startsWith('hi-in')
    ) || voices.find((v) => v.lang?.toLowerCase().startsWith('hi'));
    if (hiVoice) {
      return {
        voice: hiVoice,
        fallbackUsed: true,
        reason: 'marathi-to-hindi'
      };
    }
  }

  return { voice: null, fallbackUsed: true, reason: 'no-matching-voice' };
}

function tryPlayPreRecordedAudio(audioKey, language, { onStart, onEnd }) {
  if (!audioKey || typeof window === 'undefined' || typeof Audio === 'undefined') {
    return Promise.resolve(false);
  }

  const url = `/audio/${language}/${audioKey}.mp3`;
  return new Promise((resolve) => {
    const audio = new Audio(url);
    let started = false;

    audio.oncanplaythrough = () => {
      if (started) return;
      started = true;
      activeAudio = audio;
      onStart?.();
      audio.play().catch(() => {
        activeAudio = null;
        resolve(false);
      });
    };

    audio.onended = () => {
      activeAudio = null;
      onEnd?.();
      resolve(true);
    };

    audio.onerror = () => {
      if (activeAudio === audio) activeAudio = null;
      resolve(false);
    };

    audio.load();
  });
}

export async function speakText(
  text,
  language = 'mr',
  { audioKey = null, onStart, onEnd, onFallbackNote } = {}
) {
  if (!text) {
    onEnd?.();
    return { spoken: false, source: 'none', fallbackNote: null };
  }

  stopSpeaking();

  // 1. Try pre-recorded audio file first (e.g., public/audio/mr/explain.mp3)
  if (audioKey) {
    const playedFile = await tryPlayPreRecordedAudio(audioKey, language, {
      onStart,
      onEnd
    });
    if (playedFile) {
      onFallbackNote?.('');
      return { spoken: true, source: 'audio-file', fallbackNote: null };
    }
  }

  // 2. Fall back to browser SpeechSynthesis (after async voice loading)
  if (!isSpeechSynthesisSupported()) {
    const note =
      language === 'hi'
        ? 'इस ब्राउज़र में आवाज़ उपलब्ध नहीं है — उत्तर स्क्रीन पर दिखाया गया है।'
        : 'या ब्राउझरमध्ये आवाज उपलब्ध नाही — उत्तर स्क्रीनवर दाखवले आहे.';
    onFallbackNote?.(note);
    onEnd?.();
    return { spoken: false, source: 'text-only', fallbackNote: note };
  }

  const voices = await loadVoicesAsync();
  const { voice, fallbackUsed, reason } = findBestVoice(voices, language);

  let fallbackNote = null;
  if (fallbackUsed && reason === 'marathi-to-hindi') {
    fallbackNote =
      'या डिव्हाइसवर मराठी आवाज उपलब्ध नाही — हिंदी आवाजात वाचत आहे (मजकूर स्क्रीनवर आहे).';
  } else if (fallbackUsed) {
    fallbackNote =
      language === 'hi'
        ? 'इस डिवाइस पर हिंदी आवाज़ उपलब्ध नहीं है — उत्तर स्क्रीन पर दिखाया गया है।'
        : 'या डिव्हाइसवर मराठी आवाज उपलब्ध नाही — उत्तर स्क्रीनवर दाखवले आहे.';
  }
  onFallbackNote?.(fallbackNote || '');

  const utterance = new SpeechSynthesisUtterance(text);
  if (voice) {
    utterance.voice = voice;
    utterance.lang = voice.lang;
  } else {
    utterance.lang = language === 'hi' ? 'hi-IN' : 'mr-IN';
  }

  // Slow, clear pace for older adults
  utterance.rate = 0.88;
  utterance.pitch = 1.0;

  utterance.onstart = () => onStart?.();
  utterance.onend = () => onEnd?.();
  utterance.onerror = () => onEnd?.();

  window.speechSynthesis.speak(utterance);
  return { spoken: true, source: 'browser-tts', fallbackNote };
}
