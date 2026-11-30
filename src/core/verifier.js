/**
 * Step 3 of pipeline: Strict Answer Verification
 * Compares extracted details strictly against notice.json facts.
 * - Never assumes incomplete/ambiguous values are correct.
 * - Preserves already-verified ('correct') details unless user states a conflicting value.
 */

export function verifyDetails(extracted, notice, previousStatus = null) {
  const prev = previousStatus || {
    action: 'missing',
    amount: 'missing',
    deadline: 'missing'
  };

  const facts = notice.facts;
  const result = {
    status: { ...prev },
    turnEvaluation: {
      action: 'missing',
      amount: 'missing',
      deadline: 'missing'
    },
    heard: {
      amount: extracted.amount?.raw || null,
      deadline: extracted.deadline?.raw || null
    },
    deadlineMissingMonth: Boolean(extracted.deadline?.missingMonth)
  };

  // 1. Verify Action
  if (extracted.action?.present) {
    if (extracted.action.negative) {
      result.turnEvaluation.action = 'incorrect';
      result.status.action = 'incorrect';
    } else if (extracted.action.key === facts.action.key) {
      result.turnEvaluation.action = 'correct';
      result.status.action = 'correct';
    } else {
      result.turnEvaluation.action = 'incorrect';
      result.status.action = 'incorrect';
    }
  }

  // 2. Verify Amount (strict numeric match against notice.facts.amount.value)
  if (extracted.amount?.present) {
    if (extracted.amount.ambiguous) {
      result.turnEvaluation.amount = 'uncertain';
      if (prev.amount !== 'correct') {
        result.status.amount = 'uncertain';
      }
    } else if (extracted.amount.value === facts.amount.value) {
      result.turnEvaluation.amount = 'correct';
      result.status.amount = 'correct';
    } else {
      result.turnEvaluation.amount = 'incorrect';
      result.status.amount = 'incorrect';
    }
  }

  // 3. Verify Deadline (strict day + month match; year checked if stated)
  if (extracted.deadline?.present) {
    if (!extracted.deadline.complete || extracted.deadline.ambiguous) {
      // e.g., "next week", "5 tarikh" (missing month) -> uncertain, NEVER correct
      result.turnEvaluation.deadline = 'uncertain';
      if (prev.deadline !== 'correct') {
        result.status.deadline = 'uncertain';
      }
    } else {
      const dayMatches = extracted.deadline.day === facts.deadline.day;
      const monthMatches = extracted.deadline.month === facts.deadline.month;
      const yearMatches =
        extracted.deadline.year == null ||
        extracted.deadline.year === facts.deadline.year;

      if (dayMatches && monthMatches && yearMatches) {
        result.turnEvaluation.deadline = 'correct';
        result.status.deadline = 'correct';
      } else {
        result.turnEvaluation.deadline = 'incorrect';
        result.status.deadline = 'incorrect';
      }
    }
  }

  return result;
}
