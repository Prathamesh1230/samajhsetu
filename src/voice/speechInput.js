/**
 * Step 1 of pipeline: Browser Speech Recognition (Web Speech API)
 * Works without paid API keys in supported browsers (Chrome / Edge / Android Chrome).
 * Handles silence and unclear speech without losing conversation state.
 */

export function isSpeechRecognitionSupported() {
  if (typeof window === 'undefined') return false;
  return Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function startListening({
  language = 'mr',
  onResult,
  onSilence,
  onError,
  onEnd
}) {
  if (!isSpeechRecognitionSupported()) {
    onError?.('unsupported');
    onEnd?.();
    return null;
  }

  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;
  const recognition = new SpeechRecognition();

  recognition.lang = language === 'hi' ? 'hi-IN' : 'mr-IN';
  recognition.interimResults = false;
  recognition.continuous = false;
  recognition.maxAlternatives = 1;

  let gotResult = false;
  let hadError = false;

  recognition.onresult = (event) => {
    const transcript = event?.results?.[0]?.[0]?.transcript?.trim() || '';
    if (transcript) {
      gotResult = true;
      onResult?.(transcript);
    } else {
      onSilence?.('empty');
    }
  };

  recognition.onerror = (event) => {
    hadError = true;
    const code = event?.error || 'unknown';
    if (code === 'no-speech' || code === 'nomatch') {
      onSilence?.(code);
    } else if (code === 'not-allowed' || code === 'service-not-allowed') {
      onError?.('permission-denied');
    } else if (code === 'network') {
      onError?.('network');
    } else if (code !== 'aborted') {
      onSilence?.(code);
    }
  };

  recognition.onend = () => {
    if (!gotResult && !hadError) {
      onSilence?.('no-speech');
    }
    onEnd?.();
  };

  try {
    recognition.start();
    return recognition;
  } catch (_err) {
    onError?.('start-failed');
    onEnd?.();
    return null;
  }
}
