import React, { useEffect, useRef } from 'react';

const LABELS = {
  mr: {
    fictional: 'काल्पनिक नमुना नोटीस • FICTIONAL',
    ref: 'ग्राहक क्र.',
    activeHint: 'सध्याची ओळ'
  },
  hi: {
    fictional: 'काल्पनिक नमूना नोटिस • FICTIONAL',
    ref: 'उपभोक्ता क्र.',
    activeHint: 'संबंधित पंक्ति'
  }
};

export default function NoticeCard({
  notice,
  language,
  highlightedLineIds = [],
  onLineClick
}) {
  const ui = LABELS[language] || LABELS.mr;
  const lineRefs = useRef({});

  // Scroll the single highlighted line smoothly into view when it changes
  useEffect(() => {
    const activeId = highlightedLineIds[0];
    if (activeId && lineRefs.current[activeId]) {
      lineRefs.current[activeId].scrollIntoView({
        behavior: 'smooth',
        block: 'nearest'
      });
    }
  }, [highlightedLineIds.join(',')]);

  return (
    <section className="notice-card" aria-label="Sample notice">
      <div className="notice-top">
        <span className="fictional-badge">{ui.fictional}</span>
        <span className="notice-ref">
          {ui.ref}: {notice.consumerRef}
        </span>
      </div>

      <p className="notice-issuer">{notice.issuer[language] || notice.issuer.en}</p>
      <h2 className="notice-title">{notice.title[language] || notice.title.en}</h2>

      <ul className="notice-lines">
        {notice.lines.map((line) => {
          const isHighlighted = highlightedLineIds.includes(line.id);
          return (
            <li
              key={line.id}
              ref={(el) => {
                lineRefs.current[line.id] = el;
              }}
              className={`notice-line ${isHighlighted ? 'highlighted' : ''}`}
              onClick={() => onLineClick && onLineClick(line.id)}
            >
              <div className="notice-line-header">
                <span className="notice-line-label">
                  {line.label[language] || line.label.en}
                </span>
                {isHighlighted && (
                  <span className="line-active-tag">{ui.activeHint}</span>
                )}
              </div>
              <p className="notice-line-text">
                {line.text[language] || line.text.en}
              </p>
              <p className="notice-line-subtext">{line.text.en}</p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
