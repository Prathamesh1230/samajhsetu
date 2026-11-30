import { describe, expect, it } from 'vitest';
import notice from '../data/notice.json';
import { createInitialState, processTurn, getUnclearSpeechReplies } from '../src/core/dialogEngine.js';

describe('Bilingual replies (language toggle + Hear again follow selected language)', () => {
  it('returns every reply in both Marathi and Hindi', () => {
    let state = createInitialState();
    const t1 = processTurn(state, 'Mala ya notice madhe kay karaycha aahe?', notice, 'mr');
    expect(t1.replies.mr).toContain('भरायचे आहे');
    expect(t1.replies.hi).toContain('भरना है');

    state = t1.nextState;
    const t2 = processTurn(state, 'Bill bharaycha aahe, next week.', notice, 'mr');
    expect(t2.replies.mr).toContain('हो, वीज बिल भरायचे आहे');
    expect(t2.replies.hi).toContain('हाँ, बिजली का बिल भरना है');
    expect(t2.reply).toBe(t2.replies.mr);
  });

  it('provides the polite "please repeat" message in both languages', () => {
    const r = getUnclearSpeechReplies(notice);
    expect(r.mr).toBe('मला नीट ऐकायला आले नाही, कृपया पुन्हा सांगा.');
    expect(r.hi).toBe('मुझे ठीक से सुनाई नहीं दिया, कृपया फिर से बोलिए।');
  });
});
