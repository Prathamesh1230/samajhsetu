import React from 'react';

const COPY = {
  mr: {
    heading: 'समज तपासणी (Understanding Check)',
    action: 'कृती (Action)',
    amount: 'रक्कम (Amount)',
    deadline: 'तारीख (Deadline)',
    correct: 'बरोबर',
    incorrect: 'दुरुस्ती हवी',
    uncertain: 'स्पष्ट करा',
    missing: 'बाकी'
  },
  hi: {
    heading: 'समझ की जाँच (Understanding Check)',
    action: 'काम (Action)',
    amount: 'राशि (Amount)',
    deadline: 'तारीख (Deadline)',
    correct: 'सही',
    incorrect: 'सुधार ज़रूरी',
    uncertain: 'स्पष्ट करें',
    missing: 'बाकी'
  }
};

function getVisualTone(status) {
  if (status === 'correct') return 'green';
  if (status === 'incorrect' || status === 'uncertain') return 'orange';
  return 'grey';
}

function getStatusIcon(status) {
  if (status === 'correct') return '✓';
  if (status === 'incorrect' || status === 'uncertain') return '!';
  return '○';
}

export default function ProgressTracker({ statusMap, language }) {
  const copy = COPY[language] || COPY.mr;
  const items = [
    { key: 'action', label: copy.action, status: statusMap.action },
    { key: 'amount', label: copy.amount, status: statusMap.amount },
    { key: 'deadline', label: copy.deadline, status: statusMap.deadline }
  ];

  return (
    <section className="progress-card" aria-label="Understanding progress">
      <h2 className="section-label">{copy.heading}</h2>
      <div className="progress-grid">
        {items.map((item) => {
          const tone = getVisualTone(item.status);
          return (
            <div
              key={`${item.key}-${item.status}`}
              className={`progress-item tone-${tone} status-animate`}
            >
              <span className="progress-icon" aria-hidden="true">
                {getStatusIcon(item.status)}
              </span>
              <span className="progress-name">{item.label}</span>
              <span className="progress-state">
                {copy[item.status] || copy.missing}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
