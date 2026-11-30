import React, { useEffect, useRef } from 'react';

const COPY = {
  mr: {
    heading: 'संवाद (Conversation)',
    empty: 'खालील मोठ्या माइक बटणावर दाबा आणि विचारा: "मला या नोटीसमध्ये काय करायचे आहे?"',
    you: 'तुम्ही',
    assistant: 'SamajhSetu',
    understoodBanner: 'मुख्य तपशील समजले (Key details understood)',
    recapAction: 'कृती',
    recapAmount: 'बिल रक्कम',
    recapDeadline: 'अंतिम तारीख',
    recapLateFee: 'उशिरा शुल्क',
    understoodNote:
      'याचा अर्थ तुम्ही या सत्रात मुख्य तपशील बरोबर सांगितले आहेत — पुढील कृतीची हमी नाही.',
    tryAgain: 'पुन्हा प्रयत्न करा (Try again)'
  },
  hi: {
    heading: 'बातचीत (Conversation)',
    empty: 'नीचे बड़े माइक बटन पर दबाएँ और पूछें: "मुझे इस नोटिस में क्या करना है?"',
    you: 'आप',
    assistant: 'SamajhSetu',
    understoodBanner: 'मुख्य बातें समझ आ गईं (Key details understood)',
    recapAction: 'ज़रूरी काम',
    recapAmount: 'बिल की राशि',
    recapDeadline: 'अंतिम तारीख',
    recapLateFee: 'विलंब शुल्क',
    understoodNote:
      'इसका मतलब है कि आपने इस सत्र में मुख्य जानकारी सही बताई है — भविष्य की कार्रवाई की गारंटी नहीं है।',
    tryAgain: 'फिर से कोशिश करें (Try again)'
  }
};

export default function ConversationFeed({
  messages,
  language,
  isComplete,
  notice,
  onRestart
}) {
  const copy = COPY[language] || COPY.mr;
  const endRef = useRef(null);

  useEffect(() => {
    if (endRef.current && messages.length > 0) {
      endRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  }, [messages.length, isComplete]);

  return (
    <section className="conversation-card" aria-label="Conversation transcript">
      <h2 className="section-label">{copy.heading}</h2>

      {isComplete && notice && (
        <div className="complete-banner" role="status">
          <strong className="complete-title">✓ {copy.understoodBanner}</strong>
          <ul className="complete-recap">
            <li>
              <strong>{copy.recapAction}:</strong>{' '}
              {notice.facts.action[language] || notice.facts.action.en}
            </li>
            <li>
              <strong>{copy.recapAmount}:</strong> {notice.facts.amount.formatted}
            </li>
            <li>
              <strong>{copy.recapDeadline}:</strong>{' '}
              {notice.facts.deadline.formatted[language] ||
                notice.facts.deadline.formatted.en}
            </li>
            <li>
              <strong>{copy.recapLateFee}:</strong> {notice.facts.lateFee.formatted}
            </li>
          </ul>
          <p className="complete-disclaimer">{copy.understoodNote}</p>
          {onRestart && (
            <button
              type="button"
              className="try-again-btn"
              onClick={onRestart}
            >
              ↺ {copy.tryAgain}
            </button>
          )}
        </div>
      )}

      {messages.length === 0 ? (
        <p className="conversation-empty">{copy.empty}</p>
      ) : (
        <div className="message-list">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`message-bubble ${msg.role === 'user' ? 'msg-user' : 'msg-assistant'}`}
            >
              <span className="msg-sender">
                {msg.role === 'user' ? copy.you : copy.assistant}
                {msg.tag ? ` • ${msg.tag}` : ''}
              </span>
              <p className="msg-text">
                {msg.texts ? msg.texts[language] || msg.texts.mr : msg.text}
              </p>
            </div>
          ))}
          <div ref={endRef} />
        </div>
      )}
    </section>
  );
}
