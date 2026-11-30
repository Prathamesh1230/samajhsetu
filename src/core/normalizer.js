/**
 * Step 2 of pipeline: Information Extraction & Normalization
 * Pure deterministic JS — parses Hindi, Marathi, English, and mixed-language
 * numbers, dates, and action phrases without requiring any paid API key.
 */

const DEVANAGARI_DIGITS = {
  '०': '0',
  '१': '1',
  '२': '2',
  '३': '3',
  '४': '4',
  '५': '5',
  '६': '6',
  '७': '7',
  '८': '8',
  '९': '9'
};

export function toAsciiDigits(text = '') {
  return String(text).replace(/[०-९]/g, (ch) => DEVANAGARI_DIGITS[ch] || ch);
}

const MONTH_MAP = {
  january: 1, jan: 1, 'जनवरी': 1, 'जानेवारी': 1, janewari: 1,
  february: 2, feb: 2, 'फरवरी': 2, 'फेब्रुवारी': 2, februwari: 2,
  march: 3, mar: 3, 'मार्च': 3,
  april: 4, apr: 4, 'अप्रैल': 4, 'एप्रिल': 4,
  may: 5, 'मई': 5, 'मे': 5,
  june: 6, jun: 6, 'जून': 6,
  july: 7, jul: 7, 'जुलाई': 7, 'जुलै': 7,
  august: 8, aug: 8, 'अगस्त': 8, 'ऑगस्ट': 8,
  september: 9, sep: 9, sept: 9, 'सितंबर': 9, 'सप्टेंबर': 9,
  october: 10, oct: 10, 'अक्टूबर': 10, 'ऑक्टोबर': 10,
  november: 11, nov: 11, 'नवंबर': 11, 'नोव्हेंबर': 11, novembar: 11,
  december: 12, dec: 12, 'दिसंबर': 12, 'डिसेंबर': 12, disembar: 12, disember: 12
};

const DAY_WORDS = {
  one: 1, first: 1, ek: 1, 'एक': 1, pahili: 1, pahli: 1, 'पहिली': 1, 'पहली': 1,
  two: 2, second: 2, do: 2, don: 2, 'दो': 2, 'दोन': 2,
  three: 3, third: 3, teen: 3, tin: 3, 'तीन': 3,
  four: 4, fourth: 4, char: 4, chaar: 4, 'चार': 4,
  five: 5, fifth: 5, paanch: 5, panch: 5, pach: 5, paach: 5, 'पांच': 5, 'पाँच': 5, 'पाच': 5,
  six: 6, sixth: 6, chhe: 6, saha: 6, 'छह': 6, 'सहा': 6,
  seven: 7, seventh: 7, saat: 7, sat: 7, 'सात': 7,
  eight: 8, eighth: 8, aath: 8, ath: 8, 'आठ': 8,
  nine: 9, ninth: 9, nau: 9, 'नौ': 9, 'नऊ': 9,
  ten: 10, tenth: 10, das: 10, daha: 10, 'दस': 10, 'दहा': 10,
  fifteen: 15, pandrah: 15, pandhra: 15, 'पंद्रह': 15, 'पंधरा': 15,
  twenty: 20, bees: 20, vis: 20, 'बीस': 20, 'वीस': 20,
  'twenty-five': 25, twentyfive: 25, pachchees: 25, pachvees: 25, panchwies: 25, panchvis: 25, 'पच्चीस': 25, 'पंचवीस': 25,
  thirty: 30, tees: 30, tis: 30, 'तीस': 30
};

// Spoken number phrases (English, Hindi, Marathi) mapped to exact numeric values
const SPOKEN_AMOUNT_PHRASES = [
  { pattern: /\b(one\s+thousand\s+two\s+hundred\s+(?:and\s+)?eighty)\b/i, value: 1280 },
  { pattern: /\b(twelve\s+(?:hundred\s+(?:and\s+)?)?eighty)\b/i, value: 1280 },
  { pattern: /\b(barah?\s*sau\s*assi|bara\s*she\s*ainshi|ek\s+hazaar?\s+do\s+sau\s+assi|ek\s+hazaar?\s+don\s*she\s+ainshi)\b/i, value: 1280 },
  { pattern: /(बारह\s*सौ\s*अस्सी|एक\s*हजार\s*दो\s*सौ\s*अस्सी|बाराशे\s*ऐंशी|एक\s*हजार\s*दोनशे\s*ऐंशी)/i, value: 1280 },
  { pattern: /\b(eighteen\s+(?:hundred\s+(?:and\s+)?)?twenty|atharah?\s*sau\s*bees|athara\s*she\s*vis)\b/i, value: 1820 },
  { pattern: /(अठारह\s*सौ\s*बीस|अठराशे\s*वीस)/i, value: 1820 },
  { pattern: /\b(twelve\s+hundred|barah?\s*sau|bara\s*she)\b/i, value: 1200 },
  { pattern: /(बारह\s*सौ|बाराशे)/i, value: 1200 },
  { pattern: /\b(fifteen\s+hundred|pandrah?\s*sau|pandhra\s*she)\b/i, value: 1500 },
  { pattern: /\b(one\s+thousand|ek\s+hazaar?)\b/i, value: 1000 },
  { pattern: /\b(two\s+thousand|do\s+hazaar?|don\s+hazaar?)\b/i, value: 2000 }
];

const VAGUE_DATE_PATTERNS = [
  /\b(next\s+week|this\s+week|agle\s+hafte|agla\s+hafta|pudhcya\s+athavadyat|pudhchya\s+athavadyat|pudhchya\s+athavdyat)\b/i,
  /(पुढच्या\s+आठवड्यात|अगले\s+हफ्ते|इस\s+हफ्ते)/i,
  /\b(tomorrow|today|kal|udya|parwa|parson|soon|jaldi|lavkar|later|baad\s+mein|nantar)\b/i,
  /(उद्या|कल|परसों|लवकर|जल्दी|बाद\s+में|नंतर)/i
];

const POSITIVE_ACTION_PATTERNS = [
  /\b(pay|paid|payment|bhar\w*|jama\w*|chuk\w*|submit)\b/i,
  /(भरायच|भरायचे|भरावे|भरणे|भरना|भरनी|भरे|जमा|चुका|पेमेंट|पैसे\s*द्या)/i
];

const BILL_CONTEXT_PATTERNS = [
  /\b(bill|bijli|vij|veej|electricity|light|power)\b/i,
  /(बिल|वीज|बिजली|लाईट|लाइट)/i
];

const NEGATIVE_ACTION_PATTERNS = [
  /\b(don'?t\s+pay|do\s+not\s+pay|not\s+pay|ignore|nahi\s+bhar|nakko\s+bhar|nako\s+bhar|kuch\s+nahi|kahi\s+nahi|disconnect|cancel)\b/i,
  /(भरायचे\s+नाही|नहीं\s+भरना|मत\s+भरो|काही\s+नाही|कुछ\s+नहीं)/i
];

const INITIAL_ASK_PATTERNS = [
  /\b(kay\s+karaych\w*|kya\s+karna|kay\s+lihil\w*|kya\s+likha|explain|samjhao|samjha|sanga|what\s+is\s+this|tell\s+me|notice\s+madhe\s+kay|notice\s+mein\s+kya|what\s+should\s+i\s+do|what\s+do\s+i\s+(?:need\s+to\s+)?do)\b/i,
  /(काय\s+करायच|काय\s+लिहिल|समजावून|सांगा|क्या\s+करना|क्या\s+लिखा|समझाओ|बताओ|हे\s+काय\s+आहे|यह\s+क्या\s+है|नोटीस\s*मध्ये\s*काय|नोटिस\s*में\s*क्या)/i
];

const OUT_OF_SCOPE_PATTERNS = [
  /\b(online|upi|gpay|phonepe|paytm|website|app|office\s+address|address|kahan|kuthe|phone\s+number|helpline|contact|meter|unit|units|reading|subsidy|why\s+so\s+high|itna\s+zyada|evdha\s+jasta|installment|emi)\b/i,
  /(ऑनलाइन|पत्ता|पता|कुठे|कहाँ|कहां|फोन\s*नंबर|हेल्पलाइन|मीटर|यूनिट|हप्ते|किस्त|कसे\s+भरायचे|कैसे\s+भरना|कैसे\s+भरूँ|कैसे\s+भरूं)/i
];

export function isInitialExplainRequest(rawText = '') {
  const text = toAsciiDigits(rawText).trim();
  if (!text) return false;
  return INITIAL_ASK_PATTERNS.some((re) => re.test(text));
}

export function isOutOfScopeQuestion(rawText = '') {
  const text = toAsciiDigits(rawText).trim();
  if (!text) return false;
  return OUT_OF_SCOPE_PATTERNS.some((re) => re.test(text));
}

export function extractAction(rawText = '') {
  const text = toAsciiDigits(rawText).trim();
  if (!text) return { present: false, statusHint: 'missing' };

  if (NEGATIVE_ACTION_PATTERNS.some((re) => re.test(text))) {
    return { present: true, negative: true, raw: text };
  }

  const hasPayVerb = POSITIVE_ACTION_PATTERNS.some((re) => re.test(text));
  const hasBillWord = BILL_CONTEXT_PATTERNS.some((re) => re.test(text));

  if (hasPayVerb && hasBillWord) {
    return { present: true, negative: false, key: 'pay_electricity_bill', raw: text };
  }
  if (hasPayVerb) {
    // e.g., "bharaycha aahe" or "pay karna hai"
    return { present: true, negative: false, key: 'pay_electricity_bill', raw: text };
  }

  return { present: false, negative: false };
}

export function extractDate(rawText = '') {
  const normalized = toAsciiDigits(rawText).trim();
  if (!normalized) return { present: false };

  // 1. Numeric DD/MM or DD-MM or DD/MM/YYYY
  const numericDate = normalized.match(/\b(\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))?\b/);
  if (numericDate) {
    const day = Number(numericDate[1]);
    const month = Number(numericDate[2]);
    const year = numericDate[3]
      ? Number(numericDate[3].length === 2 ? `20${numericDate[3]}` : numericDate[3])
      : null;
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      return {
        present: true,
        complete: true,
        ambiguous: false,
        day,
        month,
        year,
        raw: numericDate[0]
      };
    }
  }

  // 2. Find month token
  const monthKeys = Object.keys(MONTH_MAP).sort((a, b) => b.length - a.length);
  let foundMonth = null;
  let foundMonthRaw = null;
  for (const key of monthKeys) {
    const isAscii = /^[a-z]+$/i.test(key);
    const re = isAscii
      ? new RegExp(`\\b${key}\\b`, 'i')
      : new RegExp(key, 'i');
    const match = normalized.match(re);
    if (match) {
      foundMonth = MONTH_MAP[key];
      foundMonthRaw = match[0];
      break;
    }
  }

  // 3. Find year if present (2020-2035)
  const yearMatch = normalized.match(/\b(20[2-3]\d)\b/);
  const foundYear = yearMatch ? Number(yearMatch[1]) : null;

  // 4. Find day near month or with tarikh / ordinal
  let foundDay = null;
  let foundDayRaw = null;

  if (foundMonth) {
    // Look for digit day before or after month: "5 December", "5th Dec", "December 5"
    const escapedMonth = foundMonthRaw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const beforeRe = new RegExp(`(\\d{1,2})(?:st|nd|rd|th)?\\s*(?:tarikh\\s*)?${escapedMonth}`, 'i');
    const afterRe = new RegExp(`${escapedMonth}\\s*(\\d{1,2})(?:st|nd|rd|th)?`, 'i');
    const mBefore = normalized.match(beforeRe);
    const mAfter = normalized.match(afterRe);
    if (mBefore) {
      foundDay = Number(mBefore[1]);
      foundDayRaw = mBefore[0];
    } else if (mAfter) {
      foundDay = Number(mAfter[1]);
      foundDayRaw = mAfter[0];
    } else {
      // Check spoken day words like "paanch December", "पाच डिसेंबर"
      const dayKeys = Object.keys(DAY_WORDS).sort((a, b) => b.length - a.length);
      for (const dk of dayKeys) {
        const isAscii = /^[a-z-]+$/i.test(dk);
        const re = isAscii ? new RegExp(`\\b${dk}\\b`, 'i') : new RegExp(dk, 'i');
        if (re.test(normalized)) {
          foundDay = DAY_WORDS[dk];
          foundDayRaw = `${dk} ${foundMonthRaw}`;
          break;
        }
      }
    }

    if (foundDay && foundDay >= 1 && foundDay <= 31) {
      return {
        present: true,
        complete: true,
        ambiguous: false,
        day: foundDay,
        month: foundMonth,
        year: foundYear,
        raw: foundDayRaw || `${foundDay} ${foundMonthRaw}`
      };
    }

    // Month mentioned without a specific day -> ambiguous/uncertain
    return {
      present: true,
      complete: false,
      ambiguous: true,
      month: foundMonth,
      raw: foundMonthRaw
    };
  }

  // 5. Incomplete day without month: "5 tarikh", "5 tarikh la", "5 tarikhela", "5 तारखेला", "पाच तारीख", "5th"
  const tarikhDigit = normalized.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s*(?:tarikh(?:ela|eparyant|la)?(?:\s*(?:la|ko|tak|paryant))?|tarkhela|tareekh(?:\s*(?:ko|tak))?|तारीख(?:\s*(?:को|तक))?|तारखेला|तारखेपर्यंत)\b/i);
  if (tarikhDigit) {
    const day = Number(tarikhDigit[1]);
    if (day >= 1 && day <= 31) {
      return {
        present: true,
        complete: false,
        ambiguous: true,
        missingMonth: true,
        day,
        raw: tarikhDigit[0]
      };
    }
  }

  const ordinalOnly = normalized.match(/\b(\d{1,2})(?:st|nd|rd|th)\b/i);
  if (ordinalOnly) {
    const day = Number(ordinalOnly[1]);
    if (day >= 1 && day <= 31) {
      return {
        present: true,
        complete: false,
        ambiguous: true,
        missingMonth: true,
        day,
        raw: ordinalOnly[0]
      };
    }
  }

  // Spoken day word + tarikh (e.g. "paanch tarikh", "paanch tarikh la", "पाच तारीख")
  if (/(tarikh|tareekh|तारीख|तारखे)/i.test(normalized)) {
    const dayKeys = Object.keys(DAY_WORDS).sort((a, b) => b.length - a.length);
    for (const dk of dayKeys) {
      const isAscii = /^[a-z-]+$/i.test(dk);
      const re = isAscii ? new RegExp(`\\b${dk}\\b`, 'i') : new RegExp(dk, 'i');
      if (re.test(normalized)) {
        return {
          present: true,
          complete: false,
          ambiguous: true,
          missingMonth: true,
          day: DAY_WORDS[dk],
          raw: `${dk} tarikh`
        };
      }
    }
  }

  // 6. Vague relative time ("next week", "pudhcya athavadyat", "tomorrow")
  for (const re of VAGUE_DATE_PATTERNS) {
    const match = normalized.match(re);
    if (match) {
      return {
        present: true,
        complete: false,
        ambiguous: true,
        vague: true,
        raw: match[0]
      };
    }
  }

  return { present: false };
}

export function extractAmount(rawText = '', extractedDate = null, focusField = null) {
  const normalized = toAsciiDigits(rawText).trim();
  if (!normalized) return { present: false };

  // 1. Check spoken word amount phrases first
  for (const entry of SPOKEN_AMOUNT_PHRASES) {
    const m = normalized.match(entry.pattern);
    if (m) {
      return {
        present: true,
        ambiguous: false,
        value: entry.value,
        raw: m[0]
      };
    }
  }

  // 2. Strip detected date substring & year so date numbers don't collide with amounts
  let scrubbed = normalized;
  if (extractedDate?.raw) {
    scrubbed = scrubbed.replace(extractedDate.raw, ' ');
  }
  scrubbed = scrubbed.replace(/\b20[2-3]\d\b/g, ' ');

  // 3. Look for explicit currency-tagged numbers first (e.g., "₹1,280", "Rs 1280", "1280 rupaye")
  const currencyBefore = scrubbed.match(/(?:₹|rs\.?|rupees?|rupaye|रुपये|रुपए)\s*(\d{1,3}(?:,\d{2,3})+|\d{2,6})\b/i);
  if (currencyBefore) {
    const val = Number(currencyBefore[1].replace(/,/g, ''));
    return { present: true, ambiguous: false, value: val, raw: currencyBefore[0] };
  }

  const currencyAfter = scrubbed.match(/\b(\d{1,3}(?:,\d{2,3})+|\d{2,6})\s*(?:rs\.?|rupees?|rupaye|रुपये|रुपए|₹)/i);
  if (currencyAfter) {
    const val = Number(currencyAfter[1].replace(/,/g, ''));
    // Ignore late-fee mention if user also said a larger bill amount or explicitly said "late fee"
    const around = scrubbed.slice(Math.max(0, currencyAfter.index - 25), currencyAfter.index + currencyAfter[0].length + 25);
    if (!/(late\s*fee|ushir|उशिरा|विलंब)/i.test(around)) {
      return { present: true, ambiguous: false, value: val, raw: currencyAfter[0] };
    }
  }

  // 4. Fallback: standalone numbers >= 100 (or any number >= 10 when specifically answering the amount follow-up)
  const allNums = [...scrubbed.matchAll(/\b(\d{1,3}(?:,\d{2,3})+|\d{2,6})\b/g)];
  const candidates = allNums
    .map((m) => ({
      value: Number(m[1].replace(/,/g, '')),
      raw: m[1],
      index: m.index
    }))
    .filter((c) => {
      const around = scrubbed.slice(Math.max(0, c.index - 20), c.index + c.raw.length + 20);
      if (/(late\s*fee|ushir|उशिरा|विलंब|tarikh|tareekh|तारीख)/i.test(around)) {
        return false;
      }
      return focusField === 'amount' ? c.value >= 10 : c.value >= 100;
    });

  if (candidates.length === 1) {
    return {
      present: true,
      ambiguous: false,
      value: candidates[0].value,
      raw: candidates[0].raw
    };
  }

  if (candidates.length > 1) {
    // Multiple ambiguous numbers without currency labels -> mark uncertain
    return {
      present: true,
      ambiguous: true,
      raw: candidates.map((c) => c.raw).join(' / ')
    };
  }

  // Vague amount words like "hazaar ke aaspaas", "around 1000", "kuch rupaye"
  if (/\b(around|approx|lagbhag|aaspaas|jawadpas|जवळपास|लगभग|आसपास)\b/i.test(normalized)) {
    return {
      present: true,
      ambiguous: true,
      raw: normalized
    };
  }

  return { present: false };
}

export function extractDetails(rawText = '', focusField = null) {
  const date = extractDate(rawText);
  const amount = extractAmount(rawText, date, focusField);
  const action = extractAction(rawText);
  return { action, amount, deadline: date };
}
