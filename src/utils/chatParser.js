/**
 * Deterministic client-side NLP-lite parser for Indian personal finance chat input.
 * Zero LLM/API calls. Extracts amounts (35k, 1.2L, 1.5 lakh, 12 lac, 1.5cr),
 * rates (8.5%, 9 percent, 10.25% p.a., at 8.7), tenures (15 yrs, 180 months, 10 yr 6 mo, 18m),
 * loan types, lenders, negative intents, and inline corrections.
 */

const UNIT_MULTIPLIER = {
  k: 1000,
  thousand: 1000,
  l: 100000,
  lac: 100000,
  lakh: 100000,
  lakhs: 100000,
  lacs: 100000,
  cr: 10000000,
  crore: 10000000,
  crores: 10000000,
};

const KNOWN_LENDERS = [
  { match: /\b(lic\s*housing|lic\s*hfl|lichfl)\b/i, name: 'LIC Housing Finance (HFC)' },
  { match: /\b(pnb\s*housing|pnbhfl)\b/i, name: 'PNB Housing Finance (HFC)' },
  { match: /\b(icici\s*home|icici\s*hfc)\b/i, name: 'ICICI Home Finance (HFC)' },
  { match: /\b(hdfc\s*credila|credila)\b/i, name: 'Credila Financial Services (NBFC)' },
  { match: /\b(bajaj\s*finserv|bajaj\s*finance|bajaj)\b/i, name: 'Bajaj Finance (NBFC)' },
  { match: /\b(aegis)\b/i, name: 'Aegis Bank (Demo Private Bank)' },
  { match: /\b(bharat\s*trust)\b/i, name: 'Bharat Trust NBFC (Demo)' },
  { match: /\b(sbi|state\s*bank)\b/i, name: 'State Bank of India (SBI)' },
  { match: /\b(hdfc)\b/i, name: 'HDFC Bank' },
  { match: /\b(icici)\b/i, name: 'ICICI Bank' },
  { match: /\b(axis)\b/i, name: 'Axis Bank' },
  { match: /\b(kotak)\b/i, name: 'Kotak Mahindra Bank' },
  { match: /\b(pnb|punjab\s*national)\b/i, name: 'Punjab National Bank (PNB)' },
  { match: /\b(bob|bank\s*of\s*baroda)\b/i, name: 'Bank of Baroda' },
  { match: /\b(canara)\b/i, name: 'Canara Bank' },
  { match: /\b(union\s*bank)\b/i, name: 'Union Bank of India' },
  { match: /\b(idfc)\b/i, name: 'IDFC FIRST Bank' },
  { match: /\b(indusind)\b/i, name: 'IndusInd Bank' },
  { match: /\b(yes\s*bank)\b/i, name: 'Yes Bank' },
];

export function parseIndianAmountToken(numStr, unitStr = '') {
  const cleaned = String(numStr || '').replace(/,/g, '');
  const num = Number(cleaned);
  if (!Number.isFinite(num) || num < 0) return null;
  const unit = String(unitStr || '').toLowerCase().trim();
  const mult = UNIT_MULTIPLIER[unit] || 1;
  return Math.round(num * mult);
}

/**
 * Normalizes common typos and shorthand before matching (zero hardcoded sentence chasing).
 */
function normalizeText(raw) {
  return String(raw || '')
    .toLowerCase()
    .replace(/\b(sall?a?ry|salry|sal)\b/g, 'salary')
    .replace(/\b(incm|incom)\b/g, 'income')
    .replace(/\b(expns\w*|exps?|spnd\w*)\b/g, 'expense')
    .replace(/\b(bils?|bll?s?)\b/g, 'bills')
    .replace(/\b(lifestyl|lfstyl|subs?)\b/g, 'lifestyle')
    .replace(/\b(svng\w*|sav\w*)\b/g, 'save')
    .replace(/\b(rem\w*|bal\w*)\b/g, 'remaining')
    .replace(/\b(amt)\b/g, 'amount')
    .replace(/\b(int|roi)\b/g, 'interest')
    .replace(/\b(idk|dont\s+know|don'?t\s+know|varies|variable|random|mixed|depends|rough|unsure|not\s+sure)\b/g, 'unknown_hint')
    .replace(/\s+/g, ' ')
    .trim();
}
/**
 * Extracts all numeric rupee-like amounts from text along with their character index.
 * Skips numbers that are clearly percentages or tenure durations.
 */
export function extractAmounts(text) {
  const s = String(text || '');
  const regex = /(?:₹|rs\.?\s*|inr\s*)?(\d{1,3}(?:,\d{2,3})+|\d+(?:\.\d+)?)\s*(crores?|cr|lakhs?|lacs?|lac|l|thousands?|k)?\b/gi;
  const found = [];
  let m;
  while ((m = regex.exec(s)) !== null) {
    const start = m.index;
    const end = start + m[0].length;
    const before = s.slice(Math.max(0, start - 6), start).toLowerCase();
    const after = s.slice(end, end + 10).toLowerCase();
    const rawNum = m[1];
    const unit = m[2] || '';

    // Skip percentages and explicit tenure counts
    if (/^\s*(%|percent|pct|p\.?a\.?)/i.test(after)) continue;
    if (/(?:\bat\s*$|@)$/i.test(before) && Number(rawNum) <= 45 && !unit) continue;
    if (/^\s*(yrs?|years?|mo|mos|months?)\b/i.test(after) && !unit) continue;
    // Skip obvious years like 2024, 2025, 2026 when bare without ₹ or unit
    const rawVal = Number(rawNum.replace(/,/g, ''));
    if (!unit && !/[₹]|rs\.?|inr/i.test(m[0]) && rawVal >= 1990 && rawVal <= 2035 && /(?:in|since|year)\s*$/i.test(before)) continue;
    // Skip tiny bare numbers (< 100) unless user explicitly wrote 0
    if (!unit && rawVal > 0 && rawVal < 100 && !/[₹]/.test(m[0])) continue;

    const val = parseIndianAmountToken(rawNum, unit);
    if (val !== null) {
      found.push({ value: val, start, end, raw: m[0].trim(), hasUnit: Boolean(unit) });
    }
  }
  return found;
}

export function extractInterestRate(text) {
  const s = String(text || '');
  // Explicit % / percent / p.a.
  let m = s.match(/(\d+(?:\.\d+)?)\s*(?:%|percent|pct|p\.?\s*a\.?)/i);
  if (m) {
    const r = Number(m[1]);
    if (Number.isFinite(r) && r >= 0 && r <= 60) return r;
  }
  // "at 8.7" or "rate is 9.2" or "roi 8.5"
  m = s.match(/(?:rate(?:\s+is|\s+of)?|roi|interest(?:\s+rate)?|@|\bat)\s*(\d{1,2}(?:\.\d+)?)\b/i);
  if (m) {
    const r = Number(m[1]);
    if (Number.isFinite(r) && r >= 0 && r <= 60) return r;
  }
  return null;
}

export function extractTenureMonths(text) {
  const s = String(text || '');
  // Compound: "10 yr 6 mo" or "10 years 6 months"
  const compound = s.match(
    /(\d+(?:\.\d+)?)\s*(?:yrs?|years?)\s*(?:and\s*)?(\d+)\s*(?:mos?|months?|m)\b/i
  );
  if (compound) {
    return Math.round(Number(compound[1]) * 12 + Number(compound[2]));
  }
  // Years only
  const yrs = s.match(/(\d+(?:\.\d+)?)\s*(?:yrs?|years?)\b/i);
  if (yrs) {
    return Math.round(Number(yrs[1]) * 12);
  }
  // Months only: "180 months", "18m", "24 mo"
  const mos = s.match(/(\d+)\s*(?:months?|mos?|m)\b/i);
  if (mos) {
    // Avoid matching standalone 'm' inside words (already handled by \b and digits)
    return Math.round(Number(mos[1]));
  }
  return null;
}

export function extractLoanType(text) {
  const s = String(text || '').toLowerCase();
  if (/\b(home|housing|mortgage|flat|house|property)\b/.test(s)) return 'Home';
  if (/\b(education|edu|student|study|college)\b/.test(s)) return 'Education';
  if (/\b(car|auto|vehicle|bike|two\s*wheeler)\b/.test(s)) return 'Car';
  if (/\b(personal|pl)\b/.test(s)) return 'Personal';
  if (/\b(credit\s*card|cc|card\s*bill|card\s*debt|card\s*balance|card)\b/.test(s)) return 'CreditCard';
  return null;
}

export function extractLender(text) {
  const s = String(text || '');
  for (const item of KNOWN_LENDERS) {
    if (item.match.test(s)) return item.name;
  }
  // Match explicit "from <Lender>" or "lender <Name>"
  const m = s.match(/(?:lender(?:\s+is)?|bank(?:\s+is)?|from)\s+([A-Za-z][A-Za-z\s&]{2,28})/i);
  if (m) {
    const candidate = m[1].trim().replace(/\s+(at|for|with|loan|rate|emi|balance).*$/i, '').trim();
    if (candidate.length >= 3 && !/^(no|none|my|the|a|an|zero)$/i.test(candidate)) {
      return candidate;
    }
  }
  return null;
}

export function extractRateType(text) {
  const s = String(text || '').toLowerCase();
  if (/\b(floating|variable|eblr|rblr)\b/.test(s)) return 'Floating';
  if (/\b(fixed)\b/.test(s)) return 'Fixed';
  if (/\b(hybrid|dual)\b/.test(s)) return 'Hybrid';
  return null;
}

export function extractSanctionYear(text) {
  const m = String(text || '').match(/\b(201\d|202\d|2030)\b/);
  return m ? Number(m[1]) : null;
}

export function isNegativeResponse(text) {
  const s = String(text || '').trim().toLowerCase();
  if (!s) return false;
  if (
    /^(no|nope|nah|none|nil|zero|0|skip|n\/a|nothing|done|no\s+loans?|no\s+debt|debt\s*free|paid\s+in\s+full|no\s+more|that'?s\s+all|continue)$/i.test(
      s
    )
  ) {
    return true;
  }
  if (/\b(no\s+loans?|no\s+active\s+loans?|debt\s*free|no\s+credit\s*card|no\s+debt|zero\s+loans?)\b/i.test(s)) {
    return true;
  }
  return false;
}

export function isContinueIntent(text) {
  return /\b(continue|next|done|skip|proceed|finish|looks\s+good|no\s+more|that'?s\s+all|see\s+report)\b/i.test(
    String(text || '').trim()
  );
}

export function isAddAnotherLoanIntent(text) {
  return /\b(add\s+another|another\s+loan|one\s+more\s+loan|more\s+loan|\+\s*loan|add\s+loan)\b/i.test(
    String(text || '').trim()
  );
}

export function extractTaxRegime(text) {
  const s = String(text || '').toLowerCase();
  if (/\bold\s+regime\b|\bswitch\s+to\s+old\b/.test(s)) return 'old';
  if (/\bnew\s+regime\b|\bswitch\s+to\s+new\b/.test(s)) return 'new';
  return null;
}

/**
 * Extracts amount tied specifically to a keyword group (handles both "35k salary" and "salary is 35k").
 */
function findKeywordAmount(text, keywordRegex) {
  const amounts = extractAmounts(text);
  if (amounts.length === 0) return null;

  const s = String(text || '');
  const kwMatches = [];
  const globalKw = new RegExp(keywordRegex.source, 'gi');
  let km;
  while ((km = globalKw.exec(s)) !== null) {
    kwMatches.push({ start: km.index, end: km.index + km[0].length });
  }
  if (kwMatches.length === 0) return null;

  // Pick closest amount to any matching keyword within 28 chars
  let best = null;
  let bestDist = Infinity;
  for (const kw of kwMatches) {
    for (const amt of amounts) {
      const dist =
        amt.start >= kw.end
          ? amt.start - kw.end
          : kw.start >= amt.end
          ? kw.start - amt.end
          : 0;
      if (!/[,;]|\band\b/i.test(s.slice(Math.min(kw.end,amt.end),Math.max(kw.start,amt.start))) && dist <= 28 && dist < bestDist) {
        bestDist = dist;
        best = amt.value;
      }
    }
  }
  return best;
}

const KW_INCOME = /\b(salary|take[\s-]*home|income|earn|earning|make|inflow|in[\s-]*hand)\b/i;
const KW_SAVINGS = /\b(save|saving|savings|saved|leftover|put\s+aside|invest|surplus|bachat|keep)\b/i;
const KW_TOTAL_EXPENSE = /\b(expenses?|spend|spending|spent|outflow|kharcha)\b/i;
const KW_BILLS = /\b(bills?|grocer(?:y|ies)|rent|utilit(?:y|ies)|essentials?|household|fixed\s*spend)\b/i;
const KW_LIFESTYLE = /\b(dining|food|travel|ott|lifestyle|misc|eating|entertainment|subscriptions?|subs?|fun|shopping)\b/i;
const KW_EMI = /\b(emi|monthly\s*payment|installment|instalment)\b/i;
const KW_PRINCIPAL = /\b(balance|principal|remaining|outstanding|left|amount|loan\s+of)\b/i;

/**
 * Main parser entry point: returns structured slots extracted from any user chat utterance.
 */
export function parseFinancialMessage(rawText) {
  const original = String(rawText || '').trim();
  const text = normalizeText(original);
  const amounts = extractAmounts(original);

  const income = findKeywordAmount(text, KW_INCOME);
  const monthlySavings = findKeywordAmount(text, KW_SAVINGS);
  const totalExpense = findKeywordAmount(text, KW_TOTAL_EXPENSE);
  // Sum independently labelled items, preserving Indian digit grouping.
  const parts = text.split(/(?:,(?!\d)|;|\+|\band\b)/i);
  function expenseTotal(pattern) {
    const values = parts.map(part => findKeywordAmount(part, pattern)).filter(value => value !== null);
    return values.length ? values.reduce((sum, value) => sum + value, 0) : null;
  }
  const bills = expenseTotal(KW_BILLS);
  const lifestyle = expenseTotal(KW_LIFESTYLE);
  const emi = findKeywordAmount(text, KW_EMI);
  const principal = findKeywordAmount(text, KW_PRINCIPAL);

  const hasRestExpenseIntent =
    /\b(rest|remaining|other|left|after|all)\b.{0,30}\b(expense\w*|goes?|go|distribut\w*|split\w*|bills?|lifestyle|everything|away|used?)\b/i.test(
      text
    ) || /\b(distribut\w*|split\s+it|divide\s+it|spread\s+it)\b/i.test(text);
  const isUncertain = /\bunknown_hint\b/.test(text);

  const rate = extractInterestRate(original);
  const tenureMonths = extractTenureMonths(original);
  const loanType = extractLoanType(original);
  const lender = extractLender(original);
  const rateType = extractRateType(original);
  const sanctionYear = extractSanctionYear(original);
  const taxRegime = extractTaxRegime(original);
  const negative = isNegativeResponse(original);
  const continueIntent = isContinueIntent(original);
  const addAnotherLoan = isAddAnotherLoanIntent(original);
  const isCorrection = /\b(actually|change|update|make\s+it|sorry|correction|fix|instead|revise|switch|flip)\b/i.test(
    original
  );

  return {
    raw: original,
    amounts,
    income,
    monthlySavings,
    totalExpense,
    bills,
    lifestyle,
    emi,
    principal,
    hasRestExpenseIntent,
    isUncertain,
    rate,
    tenureMonths,
    loanType,
    lender,
    rateType,
    sanctionYear,
    taxRegime,
    negative,
    continueIntent,
    addAnotherLoan,
    isCorrection,
    bareAmount: amounts.length === 1 ? amounts[0].value : null,
  };
}
