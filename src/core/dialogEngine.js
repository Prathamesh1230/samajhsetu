/**
 * Step 4 of pipeline: Teach-Back Dialog Engine & Response Generation
 * Strictly uses facts from notice.json.
 * - Explains -> Asks -> Verifies -> Re-explains ONLY missing/wrong/uncertain detail
 * - Initial explanation requests NEVER count as failed verification attempts
 * - Highlights ONLY the single line currently being explained or corrected
 * - Escalates politely after 2 real failed attempts on the same detail
 * - Refuses to invent facts not present in notice.json
 */

import {
  extractDetails,
  isInitialExplainRequest,
  isOutOfScopeQuestion
} from './normalizer.js';
import { verifyDetails } from './verifier.js';

export function createInitialState() {
  return {
    phase: 'initial', // 'initial' | 'verifying' | 'complete'
    status: {
      action: 'missing',
      amount: 'missing',
      deadline: 'missing'
    },
    attempts: {
      action: 0,
      amount: 0,
      deadline: 0
    },
    focusField: null,
    pendingDeadlineDay: null,
    highlightedLineIds: [],
    isComplete: false
  };
}

function getNoticeCopy(notice, language) {
  const amount = notice.facts.amount.formatted;
  const deadline =
    notice.facts.deadline.formatted[language] || notice.facts.deadline.formatted.en;
  const lateFee = notice.facts.lateFee.formatted;

  if (language === 'hi') {
    return {
      explain: `आपको ${deadline} से पहले ${amount} बिजली का बिल भरना है। देरी होने पर ${lateFee} विलंब शुल्क लगेगा।`,
      askAll:
        'अब अपने शब्दों में बताइए: आपको क्या करना है, कितने रुपये भरने हैं, और किस तारीख तक?',
      unclearSpeech: 'मुझे ठीक से सुनाई नहीं दिया, कृपया फिर से बोलिए।',
      outOfScope:
        'मैं इस नोटिस से इसकी पुष्टि नहीं कर सकता। कृपया संबंधित बिजली कार्यालय से संपर्क करें।',
      summary: `बहुत बढ़िया! आपने सभी मुख्य बातें सही बताई हैं: ${deadline} से पहले ${amount} बिजली का बिल भरना है।`,
      ackCorrect: {
        action: 'हाँ, बिजली का बिल भरना है — यह सही है।',
        amount: `हाँ, ${amount} रुपये — यह सही है।`,
        deadline: `हाँ, ${deadline} — यह सही है।`
      },
      explainField: {
        action: 'नोटिस के अनुसार आपको अंतिम तारीख से पहले बिजली का बिल भरना है।',
        amount: `नोटिस में बिल की राशि ${amount} लिखी है।`,
        deadline: `नोटिस में ${deadline} अंतिम तारीख दी गई है।`
      },
      confirmUncertain: {
        amount: (heard) =>
          `मुझे "${heard}" सुनाई दिया, लेकिन पक्का नहीं है। नोटिस में बिल की राशि ${amount} है। कृपया पूरी राशि फिर से बताइए।`,
        deadline: (heard) =>
          `मुझे "${heard}" सुनाई दिया, लेकिन यह पक्की तारीख नहीं है। नोटिस में अंतिम तारीख ${deadline} दी गई है। बिल किस तारीख तक भरना है?`,
        deadlineMissingMonth: (day) =>
          `आपने ${day} तारीख कहा। कौन सा महीना?`
      },
      askField: {
        action: 'आपको इस नोटिस के लिए क्या काम करना है?',
        amount: 'बिल की सही राशि कितने रुपये है?',
        deadline: 'बिल किस तारीख तक भरना है? (तारीख और महीना दोनों बताइए)'
      },
      escalate: (lineText) =>
        `कोई बात नहीं, यह जानकारी थोड़ी उलझन भरी हो सकती है। नोटिस की असली पंक्ति है: "${lineText}"। आप चाहें तो "फिर से सुनें" दबाएँ, या किसी भरोसेमंद व्यक्ति या बिजली कार्यालय से मदद लें।`
    };
  }

  // Default: Marathi (mr)
  return {
    explain: `तुम्हाला ${deadline} पर्यंत ${amount} वीज बिल भरायचे आहे. उशीर झाला तर ${lateFee} उशिरा शुल्क लागेल.`,
    askAll:
      'आता तुमच्या शब्दांत सांगा: तुम्हाला काय करायचे आहे, किती रुपये भरायचे आहेत, आणि कोणत्या तारखेपर्यंत?',
    unclearSpeech: 'मला नीट ऐकायला आले नाही, कृपया पुन्हा सांगा.',
    outOfScope:
      'मी या नोटीसमधून याची खात्री देऊ शकत नाही. कृपया संबंधित वीज कार्यालयाशी संपर्क साधा.',
    summary: `छान! तुम्ही सर्व मुख्य तपशील बरोबर सांगितले आहेत: ${deadline} पर्यंत ${amount} वीज बिल भरायचे आहे.`,
    ackCorrect: {
      action: 'हो, वीज बिल भरायचे आहे — हे बरोबर आहे.',
      amount: `हो, ${amount} रुपये — हे बरोबर आहे.`,
      deadline: `हो, ${deadline} — हे बरोबर आहे.`
    },
    explainField: {
      action: 'नोटीसनुसार तुम्हाला अंतिम तारखेपूर्वी वीज बिल भरायचे आहे.',
      amount: `नोटीसमध्ये बिल रक्कम ${amount} दिली आहे.`,
      deadline: `नोटीसमध्ये ${deadline} ही शेवटची तारीख दिली आहे.`
    },
    confirmUncertain: {
      amount: (heard) =>
        `मला "${heard}" ऐकायला आले, पण रक्कम स्पष्ट नाही. नोटीसमध्ये बिल रक्कम ${amount} आहे. कृपया अचूक रक्कम पुन्हा सांगा.`,
      deadline: (heard) =>
        `मला "${heard}" ऐकायला आले, पण ही अचूक तारीख नाही. नोटीसमध्ये ${deadline} ही शेवटची तारीख दिली आहे. बिल कोणत्या तारखेपर्यंत भरायचे आहे?`,
      deadlineMissingMonth: (day) =>
        `तुम्ही ${day} तारीख म्हणालात. कोणता महिना?`
    },
    askField: {
      action: 'तुम्हाला या नोटीससाठी काय करायचे आहे?',
      amount: 'वीज बिलाची रक्कम किती रुपये आहे?',
      deadline: 'बिल कोणत्या तारखेपर्यंत भरायचे आहे? (तारीख आणि महिना दोन्ही सांगा)'
    },
    escalate: (lineText) =>
      `काही हरकत नाही, हे लक्षात ठेवणे थोडे कठीण असू शकते. नोटीसमधील मूळ ओळ आहे: "${lineText}". तुम्ही "पुन्हा ऐका" वापरू शकता किंवा विश्वासू व्यक्ती किंवा वीज कार्यालयाची मदत घेऊ शकता.`
  };
}

function pickNextField(status) {
  const order = ['action', 'deadline', 'amount'];
  const wrongOrUncertain = order.find(
    (k) => status[k] === 'incorrect' || status[k] === 'uncertain'
  );
  if (wrongOrUncertain) return wrongOrUncertain;
  return order.find((k) => status[k] === 'missing') || null;
}

function getAudioKey(plan) {
  if (!plan || plan.length === 0) return null;
  if (plan.length === 1) {
    const step = plan[0];
    if (step.type === 'explain') return 'explain';
    if (step.type === 'unclear') return 'unclear';
    if (step.type === 'outOfScope') return 'out_of_scope';
    if (step.type === 'summary') return 'summary';
    if (step.type === 'ask') return `ask_${step.field}`;
    if (step.type === 'reexplain') return `reexplain_${step.field}`;
    if (step.type === 'escalate') return `escalate_${step.field}`;
    if (step.type === 'confirmMonth') return 'confirm_deadline_month';
    if (step.type === 'confirm') return `confirm_${step.field}`;
  }
  if (plan.length === 2 && plan[0].type === 'ack') {
    const second = plan[1];
    if (second.type === 'confirm') return `ack_${plan[0].field}_confirm_${second.field}`;
    if (second.type === 'confirmMonth') return `ack_${plan[0].field}_confirm_month`;
    if (second.type === 'reexplain') return `ack_${plan[0].field}_reexplain_${second.field}`;
    if (second.type === 'ask') return `ack_${plan[0].field}_ask_${second.field}`;
  }
  return null;
}

function renderPlan(plan, notice, language) {
  const copy = getNoticeCopy(notice, language);
  return plan
    .map((step) => {
      const f = step.field;
      switch (step.type) {
        case 'unclear':
          return copy.unclearSpeech;
        case 'outOfScope':
          return copy.outOfScope;
        case 'explain':
          return `${copy.explain} ${copy.askAll}`;
        case 'summary':
          return copy.summary;
        case 'ack':
          return copy.ackCorrect[f];
        case 'confirmMonth':
          return copy.confirmUncertain.deadlineMissingMonth(step.day);
        case 'confirm':
          return copy.confirmUncertain[f](step.heard);
        case 'reexplain':
          return `${copy.explainField[f]} ${copy.askField[f]}`;
        case 'ask':
          return copy.askField[f];
        case 'escalate': {
          const line = notice.lines.find((l) => l.id === f);
          const lineText = line ? line.text[language] || line.text.en : '';
          return copy.escalate(lineText);
        }
        default:
          return '';
      }
    })
    .filter(Boolean)
    .join(' ');
}

function buildResult(nextState, plan, notice, language) {
  const replies = {
    mr: renderPlan(plan, notice, 'mr'),
    hi: renderPlan(plan, notice, 'hi')
  };
  return {
    nextState,
    reply: replies[language] || replies.mr,
    replies,
    audioKey: getAudioKey(plan),
    highlightedLineIds: nextState.highlightedLineIds
  };
}

export function getUnclearSpeechReplies(notice) {
  return {
    mr: getNoticeCopy(notice, 'mr').unclearSpeech,
    hi: getNoticeCopy(notice, 'hi').unclearSpeech,
    audioKey: 'unclear'
  };
}

export function processTurn(state, rawUserText, notice, language = 'mr') {
  const text = String(rawUserText || '').trim();

  if (!text) {
    return buildResult(state, [{ type: 'unclear' }], notice, language);
  }

  // 1. Out-of-scope factual question (never invent facts outside notice.json; never count as failed attempt)
  if (isOutOfScopeQuestion(text)) {
    return buildResult(state, [{ type: 'outOfScope' }], notice, language);
  }

  // 2. Explanation request — NEVER counts as a failed verification attempt.
  // In 'initial' phase, any question or non-answer triggers explanation first, then moves to 'verifying'.
  // Even during 'verifying', explicitly asking "what should I do in this notice?" re-explains without incrementing attempts.
  if (
    isInitialExplainRequest(text) ||
    (state.phase === 'initial' && !hasAnyDetail(text))
  ) {
    const nextState = {
      ...state,
      phase: 'verifying',
      focusField: state.phase === 'initial' ? null : state.focusField,
      // Do NOT highlight all 4 lines at once — highlight only a single focused line during verification
      highlightedLineIds: state.phase === 'initial' ? [] : state.highlightedLineIds
    };
    return buildResult(nextState, [{ type: 'explain' }], notice, language);
  }

  // 3. Real verification turn
  const extracted = extractDetails(text, state.focusField);

  // If the user previously gave a day without a month (e.g. "5 tarikhela") and now gives a month (e.g. "December"),
  // combine them to evaluate the full date.
  if (
    state.pendingDeadlineDay != null &&
    extracted.deadline?.present &&
    !extracted.deadline.complete &&
    extracted.deadline.month != null &&
    extracted.deadline.day == null
  ) {
    extracted.deadline = {
      present: true,
      complete: true,
      ambiguous: false,
      day: state.pendingDeadlineDay,
      month: extracted.deadline.month,
      year: extracted.deadline.year || null,
      raw: `${state.pendingDeadlineDay} ${extracted.deadline.raw}`
    };
  }

  const verified = verifyDetails(extracted, notice, state.status);

  let nextPendingDay = state.pendingDeadlineDay ?? null;
  if (extracted.deadline?.missingMonth && extracted.deadline.day != null) {
    nextPendingDay = extracted.deadline.day;
  } else if (verified.status.deadline === 'correct' || extracted.deadline?.complete) {
    nextPendingDay = null;
  }

  const nextAttempts = { ...state.attempts };
  for (const field of ['action', 'amount', 'deadline']) {
    const evalState = verified.turnEvaluation[field];
    if (evalState === 'incorrect' || evalState === 'uncertain') {
      nextAttempts[field] = (nextAttempts[field] || 0) + 1;
    } else if (
      evalState === 'missing' &&
      state.focusField === field &&
      verified.status[field] !== 'correct'
    ) {
      nextAttempts[field] = (nextAttempts[field] || 0) + 1;
    }
  }

  const allCorrect =
    verified.status.action === 'correct' &&
    verified.status.amount === 'correct' &&
    verified.status.deadline === 'correct';

  if (allCorrect) {
    const nextState = {
      phase: 'complete',
      status: verified.status,
      attempts: nextAttempts,
      focusField: null,
      pendingDeadlineDay: null,
      highlightedLineIds: [],
      isComplete: true
    };
    return buildResult(nextState, [{ type: 'summary' }], notice, language);
  }

  const plan = [];

  // Acknowledge a newly confirmed correct item in this turn
  const newlyCorrect = ['action', 'amount', 'deadline'].filter(
    (f) => verified.turnEvaluation[f] === 'correct' && state.status[f] !== 'correct'
  );
  if (newlyCorrect.length > 0) {
    plan.push({ type: 'ack', field: newlyCorrect[0] });
  }

  const focusField = pickNextField(verified.status);
  const focusStatus = verified.status[focusField];

  if (nextAttempts[focusField] >= 2 && focusStatus !== 'correct') {
    plan.push({ type: 'escalate', field: focusField });
  } else if (
    focusField === 'deadline' &&
    focusStatus === 'uncertain' &&
    verified.deadlineMissingMonth &&
    nextPendingDay != null
  ) {
    // Ambiguity rule (e.g. "5 tarikhela"): repeat heard day and ask only for the missing month
    plan.push({ type: 'confirmMonth', field: 'deadline', day: nextPendingDay });
  } else if (focusStatus === 'uncertain' && verified.heard[focusField]) {
    plan.push({ type: 'confirm', field: focusField, heard: verified.heard[focusField] });
  } else if (focusStatus === 'incorrect') {
    plan.push({ type: 'reexplain', field: focusField });
  } else {
    plan.push({ type: 'ask', field: focusField });
  }

  const nextState = {
    phase: 'verifying',
    status: verified.status,
    attempts: nextAttempts,
    focusField,
    pendingDeadlineDay: nextPendingDay,
    // Highlight ONLY the single line currently being explained or corrected
    highlightedLineIds: focusField ? [focusField] : [],
    isComplete: false
  };

  return buildResult(nextState, plan, notice, language);
}

function hasAnyDetail(text) {
  const d = extractDetails(text);
  return Boolean(d.action.present || d.amount.present || d.deadline.present);
}
