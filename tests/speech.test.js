import { describe, expect, it } from 'vitest';
import { findBestVoice } from '../src/voice/speechOutput.js';

describe('Speech Output Voice Selection', () => {
  it('prefers mr-IN for Marathi when available (no fallback)', () => {
    const voices = [
      { name: 'Google हिन्दी', lang: 'hi-IN' },
      { name: 'Microsoft Aarohi', lang: 'mr-IN' }
    ];
    const res = findBestVoice(voices, 'mr');
    expect(res.voice.lang).toBe('mr-IN');
    expect(res.fallbackUsed).toBe(false);
  });

  it('prefers hi-IN for Hindi when available (no fallback)', () => {
    const voices = [
      { name: 'Microsoft Aarohi', lang: 'mr-IN' },
      { name: 'Google हिन्दी', lang: 'hi-IN' }
    ];
    const res = findBestVoice(voices, 'hi');
    expect(res.voice.lang).toBe('hi-IN');
    expect(res.fallbackUsed).toBe(false);
  });

  it('never silently passes Hindi off as Marathi — explicitly flags fallback', () => {
    const voices = [{ name: 'Google हिन्दी', lang: 'hi-IN' }];
    const res = findBestVoice(voices, 'mr');
    expect(res.voice.lang).toBe('hi-IN');
    expect(res.fallbackUsed).toBe(true);
    expect(res.reason).toBe('marathi-to-hindi');
  });
});
