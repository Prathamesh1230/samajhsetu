import React, { useEffect, useRef, useState } from 'react';
import notice from '../data/notice.json';
import Header from './components/Header.jsx';
import NoticeCard from './components/NoticeCard.jsx';
import ProgressTracker from './components/ProgressTracker.jsx';
import ConversationFeed from './components/ConversationFeed.jsx';
import MicControls from './components/MicControls.jsx';
import DemoBar from './components/DemoBar.jsx';
import {
  createInitialState,
  getUnclearSpeechReplies,
  processTurn
} from './core/dialogEngine.js';
import {
  isSpeechRecognitionSupported,
  startListening
} from './voice/speechInput.js';
import {
  loadVoicesAsync,
  speakText,
  stopSpeaking
} from './voice/speechOutput.js';

let msgCounter = 1;
function makeId() {
  msgCounter += 1;
  return `msg-${Date.now()}-${msgCounter}`;
}

const NOTES = {
  unsupported: {
    mr: 'या ब्राउझरमध्ये व्हॉइस इनपुट उपलब्ध नाही. कृपया Chrome/Edge वापरा किंवा खाली टाइप करा.',
    hi: 'इस ब्राउज़र में वॉइस इनपुट समर्थित नहीं है। कृपया Chrome/Edge का उपयोग करें या नीचे टाइप करें।'
  },
  permission: {
    mr: 'मायक्रोफोनची परवानगी नाही. कृपया ब्राउझरमध्ये माइकची परवानगी द्या.',
    hi: 'माइक्रोफ़ोन की अनुमति नहीं मिली। कृपया ब्राउज़र में माइक की अनुमति दें।'
  },
  network: {
    mr: 'ब्राउझर स्पीच सेवेसाठी इंटरनेट आवश्यक आहे. तुम्ही खाली टाइप करूनही वापरू शकता.',
    hi: 'ब्राउज़र स्पीच सेवा के लिए इंटरनेट आवश्यक है। आप नीचे टाइप करके भी जाँच कर सकते हैं।'
  },
  startFailed: {
    mr: 'माइक सुरू होऊ शकला नाही. कृपया पुन्हा प्रयत्न करा किंवा खाली टाइप करा.',
    hi: 'माइक शुरू नहीं हो सका। कृपया फिर से प्रयास करें या नीचे टाइप करें।'
  }
};

export default function App() {
  const [language, setLanguage] = useState('mr');
  const [aiStatus, setAiStatus] = useState('AI enhancement: key not set');
  const [aiEnabled, setAiEnabled] = useState(false);

  const [dialogState, setDialogState] = useState(() => createInitialState());
  const [messages, setMessages] = useState([]);
  // Last assistant reply in BOTH languages plus optional audioKey: { mr, hi, audioKey }
  const [lastReply, setLastReply] = useState(null);
  const [micState, setMicState] = useState('idle'); // 'idle' | 'listening' | 'processing' | 'speaking'
  const [voiceNote, setVoiceNote] = useState('');

  const recognitionRef = useRef(null);
  const dialogStateRef = useRef(dialogState);
  dialogStateRef.current = dialogState;
  const languageRef = useRef(language);
  languageRef.current = language;
  const micStateRef = useRef(micState);
  micStateRef.current = micState;

  function abortMic() {
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch (_e) {}
      recognitionRef.current = null;
    }
  }

  useEffect(() => {
    fetch('/api/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.aiMessage) setAiStatus(data.aiMessage);
        if (typeof data?.aiEnabled === 'boolean') setAiEnabled(data.aiEnabled);
      })
      .catch(() => {});

    loadVoicesAsync();

    return () => {
      abortMic();
      stopSpeaking();
    };
  }, []);

  function speakReplyObject(replyObj) {
    // Never let mic and TTS overlap: always abort mic before speaking
    abortMic();
    const lang = languageRef.current;
    const text = replyObj?.[lang] || replyObj?.mr;
    if (!text) return;
    setLastReply(replyObj);
    speakText(text, lang, {
      audioKey: replyObj.audioKey || null,
      onStart: () => setMicState('speaking'),
      onEnd: () => setMicState((prev) => (prev === 'speaking' ? 'idle' : prev)),
      onFallbackNote: (note) => setVoiceNote(note || '')
    });
  }

  function addAssistantMessage(replyObj) {
    setMessages((prev) => [
      ...prev,
      { id: makeId(), role: 'assistant', texts: replyObj }
    ]);
    speakReplyObject(replyObj);
  }

  async function maybeEnhance(replies, lang) {
    if (!aiEnabled) return replies;
    try {
      const res = await fetch('/api/enhance', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draftReply: replies[lang], language: lang })
      });
      if (!res.ok) return replies;
      const data = await res.json();
      return data?.enhanced && data?.text ? { ...replies, [lang]: data.text } : replies;
    } catch (_err) {
      return replies;
    }
  }

  async function handleUserUtterance(text, { tag = null, baseState = null } = {}) {
    const cleaned = String(text || '').trim();
    if (!cleaned) return;

    const lang = languageRef.current;
    abortMic();
    stopSpeaking();
    setMicState('processing');
    setVoiceNote('');

    const currentState = baseState || dialogStateRef.current;
    setMessages((prev) => [
      ...prev,
      { id: makeId(), role: 'user', text: cleaned, tag }
    ]);

    const { nextState, replies, audioKey } = processTurn(currentState, cleaned, notice, lang);
    const finalReplies = await maybeEnhance(replies, lang);

    dialogStateRef.current = nextState;
    setDialogState(nextState);
    addAssistantMessage({ ...finalReplies, audioKey });
  }

  function handleMicToggle() {
    // 1. If currently listening, stop listening cleanly
    if (micStateRef.current === 'listening') {
      try {
        recognitionRef.current?.stop();
      } catch (_e) {}
      recognitionRef.current = null;
      setMicState('idle');
      return;
    }

    // 2. If assistant is currently speaking, stop audio and return to idle.
    // Do NOT start mic on the same tap so the mic never captures trailing assistant audio.
    if (micStateRef.current === 'speaking') {
      stopSpeaking();
      setMicState('idle');
      return;
    }

    if (micStateRef.current === 'processing') return;

    if (!isSpeechRecognitionSupported()) {
      setVoiceNote(NOTES.unsupported[languageRef.current]);
      return;
    }

    stopSpeaking();
    setVoiceNote('');
    setMicState('listening');

    recognitionRef.current = startListening({
      language: languageRef.current,
      onResult: (transcript) => handleUserUtterance(transcript),
      onSilence: () => {
        // Browser speech silence/error never counts as failed understanding or resets progress
        addAssistantMessage(getUnclearSpeechReplies(notice));
      },
      onError: (code) => {
        const lang = languageRef.current;
        if (code === 'permission-denied') setVoiceNote(NOTES.permission[lang]);
        else if (code === 'network') setVoiceNote(NOTES.network[lang]);
        else setVoiceNote(NOTES.startFailed[lang]);
        setMicState('idle');
      },
      onEnd: () => {
        recognitionRef.current = null;
        setMicState((prev) => (prev === 'listening' ? 'idle' : prev));
      }
    });
  }

  function handleHearAgain() {
    if (!lastReply) return;
    abortMic();
    speakReplyObject(lastReply);
  }

  function handleRestart() {
    abortMic();
    stopSpeaking();
    const fresh = createInitialState();
    dialogStateRef.current = fresh;
    setDialogState(fresh);
    setMessages([]);
    setLastReply(null);
    setVoiceNote('');
    setMicState('idle');
  }

  function handleLanguageChange(nextLang) {
    if (nextLang === language) return;
    abortMic();
    stopSpeaking();
    languageRef.current = nextLang;
    setLanguage(nextLang);
    setVoiceNote('');
    setMicState('idle');
    loadVoicesAsync();
  }

  function handleRunScenario(scenario) {
    abortMic();
    stopSpeaking();
    const explainedState = { ...createInitialState(), phase: 'verifying' };
    dialogStateRef.current = explainedState;
    setDialogState(explainedState);
    setMessages([]);
    handleUserUtterance(scenario.utterance, {
      tag: 'DEMO MODE',
      baseState: explainedState
    });
  }

  return (
    <main className="app-shell">
      <Header
        language={language}
        onLanguageChange={handleLanguageChange}
        aiStatus={aiStatus}
      />

      <NoticeCard
        notice={notice}
        language={language}
        highlightedLineIds={dialogState.highlightedLineIds}
      />

      <ProgressTracker statusMap={dialogState.status} language={language} />

      <ConversationFeed
        messages={messages}
        language={language}
        isComplete={dialogState.isComplete}
        notice={notice}
        onRestart={handleRestart}
      />

      <MicControls
        language={language}
        micState={micState}
        onMicToggle={handleMicToggle}
        onHearAgain={handleHearAgain}
        canHearAgain={Boolean(lastReply)}
        onRestart={handleRestart}
        onTextSubmit={(text) => handleUserUtterance(text)}
        voiceNote={voiceNote}
      />

      <DemoBar
        notice={notice}
        language={language}
        onRunScenario={handleRunScenario}
      />

      <footer className="app-footer">
        SamajhSetu is a comprehension aid only — not official, legal, or
        financial advice. Uses fictional sample data and stores no audio or
        personal data.
      </footer>
    </main>
  );
}
