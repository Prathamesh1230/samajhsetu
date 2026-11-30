import React from 'react';

export default function Header({ language, onLanguageChange, aiStatus }) {
  return (
    <header className="app-header">
      <div className="header-top">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            स
          </div>
          <div>
            <h1 className="brand-title">SamajhSetu</h1>
            <p className="brand-tagline">
              Don&apos;t just explain. Make sure it&apos;s understood.
            </p>
          </div>
        </div>
      </div>

      <div className="header-controls">
        <div
          className="lang-toggle"
          role="group"
          aria-label="Select language"
        >
          <button
            type="button"
            className={`lang-btn ${language === 'mr' ? 'active' : ''}`}
            aria-pressed={language === 'mr'}
            onClick={() => onLanguageChange('mr')}
          >
            मराठी (Marathi)
          </button>
          <button
            type="button"
            className={`lang-btn ${language === 'hi' ? 'active' : ''}`}
            aria-pressed={language === 'hi'}
            onClick={() => onLanguageChange('hi')}
          >
            हिन्दी (Hindi)
          </button>
        </div>

        <span className="status-pill" title="Core app works without any API key">
          {aiStatus}
        </span>
      </div>
    </header>
  );
}
