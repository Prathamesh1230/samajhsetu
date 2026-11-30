import React from 'react';
import { buildDemoScenarios } from '../core/scenarios.js';

export default function DemoBar({ notice, language, onRunScenario }) {
  const scenarios = buildDemoScenarios(notice, language);

  return (
    <section className="demo-card" aria-label="Demo Mode scenarios">
      <div className="demo-header">
        <h2 className="section-label" style={{ margin: 0 }}>
          DEMO MODE
        </h2>
        <span className="demo-badge">Testing fallback • Not live mic</span>
      </div>
      <p className="demo-note">
        {language === 'hi'
          ? 'माइक के बिना सत्यापन लूप की जाँच के लिए किसी भी उदाहरण पर टैप करें:'
          : 'माइकशिवाय तपासणी लूप पाहण्यासाठी खालील उदाहरणावर टॅप करा:'}
      </p>
      <div className="demo-buttons">
        {scenarios.map((s) => (
          <button
            key={s.id}
            type="button"
            className="demo-btn"
            onClick={() => onRunScenario(s)}
          >
            <strong>{s.title}</strong>
            <span>&ldquo;{s.utterance}&rdquo;</span>
          </button>
        ))}
      </div>
    </section>
  );
}
