import React, { useState } from 'react';

const COPY = {
  mr: {
    speak: 'बोला (Speak)',
    listening: 'ऐकत आहे... बोला',
    processing: 'तपासत आहे...',
    speaking: 'बोलत आहे...',
    hearAgain: 'पुन्हा ऐका (Hear again)',
    restart: 'पुन्हा सुरू करा',
    typeLabel: 'टाइप करून उत्तर द्या (चाचणी / सहाय्यासाठी)',
    typePlaceholder: 'उदा. मला या नोटीसमध्ये काय करायचे आहे?',
    send: 'पाठवा'
  },
  hi: {
    speak: 'बोलें (Speak)',
    listening: 'सुन रहा है... बोलिए',
    processing: 'जाँच रहा है...',
    speaking: 'बोल रहा है...',
    hearAgain: 'फिर से सुनें (Hear again)',
    restart: 'फिर से शुरू करें',
    typeLabel: 'टाइप करके लिखें (टेस्टिंग / सहायता के लिए)',
    typePlaceholder: 'जैसे: मुझे इस नोटिस में क्या करना है?',
    send: 'भेजें'
  }
};

export default function MicControls({
  language,
  micState,
  onMicToggle,
  onHearAgain,
  canHearAgain,
  onRestart,
  onTextSubmit,
  voiceNote
}) {
  const [draft, setDraft] = useState('');
  const copy = COPY[language] || COPY.mr;

  const micLabel =
    micState === 'listening'
      ? copy.listening
      : micState === 'processing'
        ? copy.processing
        : micState === 'speaking'
          ? copy.speaking
          : copy.speak;

  function handleSubmit(e) {
    e.preventDefault();
    const cleaned = draft.trim();
    if (!cleaned) return;
    onTextSubmit(cleaned);
    setDraft('');
  }

  return (
    <section className="controls-card" aria-label="Voice and text controls">
      <button
        type="button"
        className={`mic-button state-${micState}`}
        onClick={onMicToggle}
        disabled={micState === 'processing'}
      >
        <span className="mic-icon" aria-hidden="true">
          {micState === 'listening' ? (
            <svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor">
              <rect x="6" y="6" width="12" height="12" rx="2" />
            </svg>
          ) : (
            <svg
              width="24"
              height="24"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <rect x="9" y="2" width="6" height="12" rx="3" fill="currentColor" />
              <path d="M5 10a7 7 0 0 0 14 0" />
              <line x1="12" y1="17" x2="12" y2="21" />
              <line x1="8" y1="21" x2="16" y2="21" />
            </svg>
          )}
        </span>
        <span>{micLabel}</span>
      </button>

      {voiceNote && (
        <p className="voice-note" role="status">
          {voiceNote}
        </p>
      )}

      <div className="secondary-actions">
        <button
          type="button"
          className="secondary-btn"
          onClick={onHearAgain}
          disabled={!canHearAgain}
        >
          🔊 {copy.hearAgain}
        </button>
        <button type="button" className="ghost-btn" onClick={onRestart}>
          ↺ {copy.restart}
        </button>
      </div>

      <form className="fallback-form" onSubmit={handleSubmit}>
        <label htmlFor="fallback-input" className="fallback-label">
          {copy.typeLabel}
        </label>
        <div className="fallback-row">
          <input
            id="fallback-input"
            type="text"
            className="fallback-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={copy.typePlaceholder}
          />
          <button type="submit" className="send-btn">
            {copy.send}
          </button>
        </div>
      </form>
    </section>
  );
}
