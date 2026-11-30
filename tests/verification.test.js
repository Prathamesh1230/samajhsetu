import { describe, expect, it } from 'vitest';
import notice from '../data/notice.json';
import { extractDetails } from '../src/core/normalizer.js';
import { verifyDetails } from '../src/core/verifier.js';
import { createInitialState, processTurn } from '../src/core/dialogEngine.js';
import { buildDemoScenarios } from '../src/core/scenarios.js';

describe('1. Conversation State Rules', () => {
  it('first question ("Mala ya notice madhe kay karaycha aahe?") explains and NEVER counts as a failed attempt', () => {
    const initial = createInitialState();
    const t1 = processTurn(initial, 'Mala ya notice madhe kay karaycha aahe?', notice, 'mr');
    expect(t1.nextState.phase).toBe('verifying');
    expect(t1.nextState.attempts).toEqual({ action: 0, amount: 0, deadline: 0 });
    expect(t1.nextState.status).toEqual({ action: 'missing', amount: 'missing', deadline: 'missing' });
    expect(t1.reply).toContain('₹1,280');
    expect(t1.reply).toContain('5 डिसेंबर 2026');
    expect(t1.highlightedLineIds).toEqual([]); // Never highlights all 4 lines at once
  });

  it('asking to re-explain mid-conversation does NOT increment failed attempts or lose verified details', () => {
    let state = createInitialState();
    state = processTurn(state, 'Mala ya notice madhe kay karaycha aahe?', notice, 'mr').nextState;
    state = processTurn(state, 'Bill bharaycha aahe, next week.', notice, 'mr').nextState;
    expect(state.status.action).toBe('correct');
    expect(state.attempts.deadline).toBe(1);

    const reExplain = processTurn(state, 'Mala ya notice madhe kay karaycha aahe?', notice, 'mr');
    expect(reExplain.nextState.status.action).toBe('correct');
    expect(reExplain.nextState.attempts.deadline).toBe(1); // unchanged!
  });

  it('empty / unclear speech does NOT increment attempts or lose progress', () => {
    let state = createInitialState();
    state = processTurn(state, 'Mala ya notice madhe kay karaycha aahe?', notice, 'mr').nextState;
    state = processTurn(state, 'Bill bharaycha aahe', notice, 'mr').nextState;
    const silent = processTurn(state, '   ', notice, 'mr');
    expect(silent.nextState.status.action).toBe('correct');
    expect(silent.nextState.attempts).toEqual({ action: 0, amount: 0, deadline: 0 });
  });

  it('two-attempt limit applies only to real verification attempts on that specific detail', () => {
    let state = createInitialState();
    state = processTurn(state, 'Explain this notice', notice, 'hi').nextState;
    expect(state.attempts.deadline).toBe(0);

    // Attempt 1 on deadline
    state = processTurn(state, 'Bill bharna hai, 10 December ko, 1280 rupaye', notice, 'hi').nextState;
    expect(state.attempts.deadline).toBe(1);
    expect(state.highlightedLineIds).toEqual(['deadline']);

    // Attempt 2 on deadline -> polite escalation
    const t3 = processTurn(state, '15 December', notice, 'hi');
    expect(t3.nextState.attempts.deadline).toBe(2);
    expect(t3.reply).toContain('बिजली कार्यालय');
    expect(t3.highlightedLineIds).toEqual(['deadline']);
  });
});

describe('2. Verification Checker (Cases A–E + HI/MR/EN/digits)', () => {
  it('Case A: all correct', () => {
    let state = createInitialState();
    state = processTurn(state, 'Mala ya notice madhe kay karaycha aahe?', notice, 'mr').nextState;
    const t2 = processTurn(state, 'Mala 5 December paryant 1,280 rupaye bill bharaycha aahe.', notice, 'mr');
    expect(t2.nextState.status).toEqual({
      action: 'correct',
      amount: 'correct',
      deadline: 'correct'
    });
    expect(t2.nextState.isComplete).toBe(true);
    expect(t2.highlightedLineIds).toEqual([]);
  });

  it('Case B: "Bill bharaycha aahe, next week" -> Action correct, Amount missing, Deadline uncertain', () => {
    let state = createInitialState();
    state = processTurn(state, 'Mala ya notice madhe kay karaycha aahe?', notice, 'mr').nextState;
    const t2 = processTurn(state, 'Bill bharaycha aahe, next week', notice, 'mr');
    expect(t2.nextState.status).toEqual({
      action: 'correct',
      amount: 'missing',
      deadline: 'uncertain'
    });
    expect(t2.reply).toContain('हो, वीज बिल भरायचे आहे');
    expect(t2.reply).toContain('5 डिसेंबर 2026');
    expect(t2.highlightedLineIds).toEqual(['deadline']); // Only deadline line highlighted

    // Follow-up fixes deadline -> action stays verified, now asks amount
    const t3 = processTurn(t2.nextState, '5 December', notice, 'mr');
    expect(t3.nextState.status).toEqual({
      action: 'correct',
      amount: 'missing',
      deadline: 'correct'
    });
    expect(t3.highlightedLineIds).toEqual(['amount']);

    // Follow-up fixes amount -> complete
    const t4 = processTurn(t3.nextState, '1280', notice, 'mr');
    expect(t4.nextState.isComplete).toBe(true);
  });

  it('Case C: Rs 1,820 and 10 December -> both incorrect, corrected from notice, follow-ups asked', () => {
    let state = createInitialState();
    state = processTurn(state, 'Mala ya notice madhe kay karaycha aahe?', notice, 'mr').nextState;
    const t2 = processTurn(state, 'Mala Rs 1,820 bill 10 December paryant bharaycha aahe.', notice, 'mr');
    expect(t2.nextState.status).toEqual({
      action: 'correct',
      amount: 'incorrect',
      deadline: 'incorrect'
    });
    expect(t2.reply).toContain('5 डिसेंबर 2026');
    expect(t2.highlightedLineIds).toEqual(['deadline']);

    // User corrects deadline -> now corrects amount with single highlight on amount
    const t3 = processTurn(t2.nextState, '5 December', notice, 'mr');
    expect(t3.nextState.status).toEqual({
      action: 'correct',
      amount: 'incorrect',
      deadline: 'correct'
    });
    expect(t3.reply).toContain('₹1,280');
    expect(t3.highlightedLineIds).toEqual(['amount']);
  });

  it('Case D: "5 tarikhela" -> repeats heard day, asks only for missing month (MR & HI), and evaluates full date on next turn', () => {
    let state = createInitialState();
    const t1 = processTurn(state, 'Mala ya notice madhe kay karaycha aahe?', notice, 'mr');
    const t2 = processTurn(t1.nextState, 'Bill bharaycha aahe 5 tarikhela', notice, 'mr');

    expect(t2.nextState.status.action).toBe('correct');
    expect(t2.nextState.status.deadline).toBe('uncertain');
    expect(t2.nextState.pendingDeadlineDay).toBe(5);
    expect(t2.replies.mr).toContain('तुम्ही 5 तारीख म्हणालात. कोणता महिना?');
    expect(t2.replies.hi).toContain('आपने 5 तारीख कहा। कौन सा महीना?');
    expect(t2.replies.mr).not.toContain('डिसेंबर'); // Never assumes December
    expect(t2.replies.mr).not.toBe(t1.replies.mr); // More specific than the first question
    expect(t2.highlightedLineIds).toEqual(['deadline']);

    // Next answer gives only the month -> evaluates full date (5 December = correct)
    const t3 = processTurn(t2.nextState, 'December', notice, 'mr');
    expect(t3.nextState.status.deadline).toBe('correct');
    expect(t3.nextState.pendingDeadlineDay).toBeNull();
    expect(t3.highlightedLineIds).toEqual(['amount']);

    // Final answer gives amount -> completes
    const t4 = processTurn(t3.nextState, '1280', notice, 'mr');
    expect(t4.nextState.isComplete).toBe(true);
  });

  it('missing-month followed by wrong month triggers 2-attempt escalation, and user can still answer and finish after escalation', () => {
    let state = createInitialState();
    state = processTurn(state, 'Mala ya notice madhe kay karaycha aahe?', notice, 'mr').nextState;

    // Attempt 1 on deadline: missing month
    const t2 = processTurn(state, 'Bill bharaycha aahe 5 tarikhela', notice, 'mr');
    expect(t2.nextState.attempts.deadline).toBe(1);
    expect(t2.reply).toContain('तुम्ही 5 तारीख म्हणालात. कोणता महिना?');

    // Attempt 2 on deadline: wrong month -> 5 November = incorrect -> escalation
    const t3 = processTurn(t2.nextState, 'November', notice, 'mr');
    expect(t3.nextState.status.deadline).toBe('incorrect');
    expect(t3.nextState.attempts.deadline).toBe(2);
    expect(t3.reply).toContain('वीज कार्यालयाची मदत');

    // After escalation, user can still answer correctly and finish
    const t4 = processTurn(t3.nextState, '5 December', notice, 'mr');
    expect(t4.nextState.status.deadline).toBe('correct');
    expect(t4.nextState.isComplete).toBe(false);

    const t5 = processTurn(t4.nextState, '1280', notice, 'mr');
    expect(t5.nextState.status).toEqual({
      action: 'correct',
      amount: 'correct',
      deadline: 'correct'
    });
    expect(t5.nextState.isComplete).toBe(true);
  });

  it('Case E: "Electricity bill 5 December tak 1280 rupees bharna hai" -> all correct', () => {
    const ext = extractDetails('Electricity bill 5 December tak 1280 rupees bharna hai');
    const res = verifyDetails(ext, notice);
    expect(res.status).toEqual({
      action: 'correct',
      amount: 'correct',
      deadline: 'correct'
    });
  });

  it('normalizes spoken Hindi, Marathi, English, and Devanagari numbers & dates', () => {
    const variants = [
      'twelve eighty bill pay karna hai 5 December tak',
      'barah sau assi rupaye paanch December tak bill bharna hai',
      'ek hazaar donshe ainshi rupaye 5 December paryant bill bharaycha aahe',
      'मला ५ डिसेंबर पर्यंत १२८० रुपये वीज बिल भरायचे आहे',
      'पांच दिसंबर तक बारह सौ अस्सी रुपये बिजली का बिल भरना है'
    ];

    for (const phrase of variants) {
      const ext = extractDetails(phrase);
      const res = verifyDetails(ext, notice);
      expect(res.status.amount).toBe('correct');
      expect(res.status.deadline).toBe('correct');
      expect(res.status.action).toBe('correct');
    }
  });

  it('strictly rejects wrong numbers and wrong dates/years', () => {
    expect(verifyDetails(extractDetails('1200 rupaye bill bharna hai'), notice).status.amount).toBe('incorrect');
    expect(verifyDetails(extractDetails('5 November ko bill bharna hai'), notice).status.deadline).toBe('incorrect');
    expect(verifyDetails(extractDetails('5 December 2025 ko bill bharna hai'), notice).status.deadline).toBe('incorrect');
  });

  it('refuses to invent facts not in notice.json and preserves progress', () => {
    let state = createInitialState();
    state = processTurn(state, 'Mala ya notice madhe kay karaycha aahe?', notice, 'mr').nextState;
    state = processTurn(state, 'Bill bharaycha aahe', notice, 'mr').nextState;

    const oos = processTurn(state, 'Online UPI se kaise bharu?', notice, 'hi');
    expect(oos.reply).toContain('पुष्टि नहीं कर सकता');
    expect(oos.nextState.status.action).toBe('correct');
  });

  it('Demo Mode scenarios A, B, and C stay consistent with notice.json', () => {
    const scenarios = buildDemoScenarios(notice, 'mr');
    const explained = { ...createInitialState(), phase: 'verifying' };

    expect(processTurn(explained, scenarios[0].utterance, notice, 'mr').nextState.isComplete).toBe(true);
    expect(processTurn(explained, scenarios[1].utterance, notice, 'mr').nextState.status).toEqual({
      action: 'correct',
      amount: 'missing',
      deadline: 'uncertain'
    });
    expect(processTurn(explained, scenarios[2].utterance, notice, 'mr').nextState.status).toEqual({
      action: 'correct',
      amount: 'incorrect',
      deadline: 'incorrect'
    });
  });
});
