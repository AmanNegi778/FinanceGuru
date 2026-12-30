/**
 * Conditional slot-filling chat state machine for RupeeGuard intake.
 * Stages:
 *   1. income_spend   -> income, bills, lifestyle
 *   2. loans_debt     -> skipped immediately on "No loans", or collects missing loan/card slots
 *   3. optimize       -> summary + wired action buttons
 *
 * Strictly deterministic: never silently assumes 0 or guesses missing loan numbers.
 */

import { parseFinancialMessage } from './chatParser.js';
import { estimateTaxSlab } from './taxEstimator.js';
import { computeEMI, inferMonthsFromEMI, formatINR, formatShortINR, formatTenureMonths } from './financeMath.js';

export const CHAT_STAGES = [
  { id: 'income_spend', label: 'Income & Spend' },
  { id: 'loans_debt', label: 'Loans & Debt' },
  { id: 'optimize', label: 'Optimize & Protect' },
];

export const INITIAL_CHAT_STATE = {
  stage: 'income_spend', // 'income_spend' | 'loans_debt' | 'optimize'
  debtSkipped: false,
  awaitingLoanConfirm: false,
  askedSpendOnce: false,
  fallbackCount: 0,
  lastAmbiguousSecondAmount: null, // for 1-click "Treat as savings" vs "Treat as spending"
  pendingLoan: null, // { type, principal, annualRatePercent, remainingMonths, currentEmi, lender, rateType, sanctionYear }
  pendingCard: null, // { revolvingBalance, monthlyRatePercent }
};

function splitExpenseEstimate(total) {
  const cleanTotal = Math.max(0, Math.round(total));
  // 75% essentials / 25% lifestyle, rounded nicely so bills + lifestyle === total exactly
  const bills = Math.round((cleanTotal * 0.75) / 100) * 100;
  const clampedBills = Math.min(cleanTotal, bills);
  return {
    bills: clampedBills,
    lifestyle: cleanTotal - clampedBills,
  };
}

export function createWelcomeMessages() {
  return [
    {
      id: 'msg-welcome',
      role: 'bot',
      text: 'Hi! Tell me your monthly take-home salary plus rough monthly bills and lifestyle spend. Or tap a quick reply below.',
      chips: [
        '₹35K salary, ₹15K bills, ₹5K lifestyle',
        '₹80K salary, ₹30K bills, ₹10K lifestyle',
        '₹1.5L salary, ₹55K bills, ₹20K lifestyle',
      ],
      showSampleButton: true,
    },
  ];
}

function getSpendChips(monthlyIncome) {
  if (!monthlyIncome || monthlyIncome <= 40000) {
    return ['₹10K bills, ₹3K lifestyle', '₹15K bills, ₹5K lifestyle', '₹20K bills, ₹5K lifestyle'];
  }
  if (monthlyIncome <= 90000) {
    return ['₹20K bills, ₹8K lifestyle', '₹30K bills, ₹10K lifestyle', '₹40K bills, ₹12K lifestyle'];
  }
  return ['₹35K bills, ₹15K lifestyle', '₹50K bills, ₹15K lifestyle', '₹60K bills, ₹20K lifestyle'];
}

function getLoanPromptChips() {
  return ['No loans', 'Home loan', 'Education loan', 'Car / Personal loan', 'Credit card'];
}

function nextMissingLoanField(loan) {
  if (!loan.type) return 'type';
  if (!loan.principal || loan.principal <= 0) return 'principal';
  if (loan.annualRatePercent === null || loan.annualRatePercent === undefined) return 'rate';
  if (
    (!loan.remainingMonths || loan.remainingMonths <= 0) &&
    (!loan.currentEmi || loan.currentEmi <= 0)
  ) {
    return 'tenure_or_emi';
  }
  return null;
}

function promptForLoanField(loan, field) {
  const label = `${loan.type} loan`;
  if (field === 'principal') {
    const chips =
      loan.type === 'Home'
        ? ['₹25L balance', '₹35L balance', '₹50L balance']
        : loan.type === 'Education'
        ? ['₹4L balance', '₹8L balance', '₹15L balance']
        : ['₹2L balance', '₹5L balance', '₹8L balance'];
    return {
      text: `Got it, a ${label}. What is the remaining unpaid balance (principal)?`,
      chips,
    };
  }
  if (field === 'rate') {
    const chips =
      loan.type === 'Home'
        ? ['8.5%', '8.75%', '9.2%']
        : loan.type === 'Education'
        ? ['9.5%', '10.5%', '11.5%']
        : ['9.2%', '11.5%', '13.5%'];
    return {
      text: `What annual interest rate (%) are you paying on this ${label}?`,
      chips,
    };
  }
  if (field === 'tenure_or_emi') {
    const chips =
      loan.type === 'Home'
        ? ['10 years left', '15 years left', '20 years left']
        : ['3 years left', '5 years left', '7 years left'];
    return {
      text: `How many years/months are left on this ${label}? (Or tell me your current monthly EMI.)`,
      chips,
    };
  }
  return { text: 'Which type of loan is it?', chips: getLoanPromptChips() };
}

function finalizePendingLoan(loan, prevProfile) {
  let months = loan.remainingMonths;
  let emi = loan.currentEmi;

  if ((!months || months <= 0) && emi > 0) {
    const inferred = inferMonthsFromEMI(loan.principal, loan.annualRatePercent, emi);
    if (!inferred.ok) {
      return {
        error:
          inferred.reason === 'non_amortizing'
            ? `Careful: at ${loan.annualRatePercent}% p.a., ${formatINR(emi)}/mo does not even cover monthly interest (${formatINR(inferred.minInterestOnlyEmi)}/mo), so the balance will never shrink. Share your remaining tenure or a higher EMI.`
            : 'Please share a valid remaining tenure or monthly EMI.',
      };
    }
    months = inferred.months;
  } else {
    emi = Math.round(computeEMI(loan.principal, loan.annualRatePercent, months));
  }

  const savedLoan = {
    id: `loan-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    type: loan.type,
    lender: loan.lender || (loan.type === 'Home' ? 'State Bank of India (SBI)' : 'Unspecified Lender'),
    rateType: loan.rateType || 'Floating',
    sanctionYear: loan.sanctionYear || 2026,
    occupancy: loan.occupancy || 'self-occupied',
    principal: Math.round(loan.principal),
    annualRatePercent: Number(loan.annualRatePercent),
    remainingTenureYears: Number((months / 12).toFixed(4)),
    currentEmi: emi,
  };

  return {
    savedLoan,
    nextProfile: {
      ...prevProfile,
      loans: [...prevProfile.loans, savedLoan],
    },
  };
}

function buildOptimizeMessage(profile) {
  const hasLoans = profile.loans.length > 0;
  const hasCard = (profile.creditCard?.revolvingBalance || 0) > 0;
  if (hasLoans) {
    return {
      text: `Snapshot ready! With ${profile.loans.length} active loan${profile.loans.length > 1 ? 's' : ''}${hasCard ? ' and an unpaid card balance' : ''}, pick what you want to check next.`,
      chips: [],
      showOptimizeActions: true,
    };
  }
  if (hasCard) {
    return {
      text: `Snapshot ready! You have ${formatINR(profile.creditCard.revolvingBalance)} in unpaid card debt. Jump straight into your leak check, PDF auditor, or filtered alerts.`,
      chips: [],
      showOptimizeActions: true,
    };
  }
  return {
    text: 'Nice, debt-free profile! Your snapshot is ready. You can audit a policy PDF, inspect your cashflow, or review rule alerts.',
    chips: [],
    showOptimizeActions: true,
  };
}

/**
 * Pure deterministic turn processor.
 * Returns { nextProfile, nextChatState, botMessage, profileCompleted }.
 */
export function processChatTurn({ text, profile, chatState, profileCompleted }) {
  const parsed = parseFinancialMessage(text);
  let nextProfile = JSON.parse(JSON.stringify(profile));
  let nextChatState = JSON.parse(JSON.stringify(chatState));
  let nextCompleted = profileCompleted;
  const updates = [];

  // 1) Always apply explicit regime switch or inline income/bill/lifestyle corrections
  if (parsed.taxRegime) {
    nextProfile.taxRegime = parsed.taxRegime;
    if (nextProfile.taxSlabAuto !== false) {
      nextProfile.taxSlab = estimateTaxSlab(nextProfile.takeHomeIncome, parsed.taxRegime).rate;
    }
    updates.push(`Tax regime set to ${parsed.taxRegime === 'old' ? 'Old' : 'New'}`);
  }

  if (parsed.income !== null) {
    nextProfile.takeHomeIncome = parsed.income;
    if (nextProfile.taxSlabAuto !== false) {
      nextProfile.taxSlab = estimateTaxSlab(parsed.income, nextProfile.taxRegime).rate;
    }
    updates.push(`Income ${formatShortINR(parsed.income)}/mo`);
  }
  if (parsed.bills !== null) {
    nextProfile.householdBills = parsed.bills;
    updates.push(`Bills ${formatShortINR(parsed.bills)}/mo`);
  }
  if (parsed.lifestyle !== null) {
    nextProfile.diningSubscriptions = parsed.lifestyle;
    updates.push(`Lifestyle ${formatShortINR(parsed.lifestyle)}/mo`);
  }

  // Inline correction of the most recent loan's rate (e.g. "actually rate is 8.9%")
  if (
    parsed.isCorrection &&
    !nextChatState.pendingLoan &&
    parsed.rate !== null &&
    nextProfile.loans.length > 0
  ) {
    const idx = nextProfile.loans.length - 1;
    const loan = nextProfile.loans[idx];
    loan.annualRatePercent = parsed.rate;
    const months = Math.max(1, Math.round((loan.remainingTenureYears || 1) * 12));
    loan.currentEmi = Math.round(computeEMI(loan.principal, parsed.rate, months));
    updates.push(`Updated ${loan.type} loan rate to ${parsed.rate}%`);
  }

  // Handle pure inline corrections cleanly when not filling a brand-new stage
  if (
    parsed.isCorrection &&
    updates.length > 0 &&
    !nextChatState.pendingLoan &&
    nextChatState.stage !== 'income_spend'
  ) {
    return {
      nextProfile,
      nextChatState,
      profileCompleted: nextCompleted,
      botMessage: {
        id: `bot-${Date.now()}`,
        role: 'bot',
        text: `Updated: ${updates.join(', ')}. Your snapshot recalculated immediately.`,
        chips:
          nextChatState.stage === 'optimize'
            ? []
            : nextChatState.awaitingLoanConfirm
            ? ['Add another loan', 'Continue']
            : getLoanPromptChips(),
        showOptimizeActions: nextChatState.stage === 'optimize',
      },
    };
  }

  // 2) STAGE: income_spend (3-tier: keyword -> structural number inference -> non-blocking fallback)
  if (nextChatState.stage === 'income_spend') {
    let derivedSplitNote = '';
    const hasExplicitBreakdown = parsed.bills !== null || parsed.lifestyle !== null;

    // Handle 1-click disambiguation from previous ambiguous 2-number input
    if (
      nextChatState.lastAmbiguousSecondAmount !== null &&
      /\btreat\s+as\s+(savings|spending)\b/i.test(parsed.raw)
    ) {
      const amt = nextChatState.lastAmbiguousSecondAmount;
      nextChatState.lastAmbiguousSecondAmount = null;
      const isSav = /savings/i.test(parsed.raw);
      const expenseTotal = isSav
        ? Math.max(0, nextProfile.takeHomeIncome - amt)
        : Math.max(0, amt);
      const { bills, lifestyle } = splitExpenseEstimate(expenseTotal);
      nextProfile.householdBills = bills;
      nextProfile.diningSubscriptions = lifestyle;
      nextChatState.stage = 'loans_debt';
      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: isSav
            ? `Got it, treating ${formatINR(amt)} as monthly savings (${formatINR(bills)} bills + ${formatINR(lifestyle)} lifestyle). Any active loans or unpaid credit card balances?`
            : `Got it, treating ${formatINR(amt)} as total spending (${formatINR(bills)} bills + ${formatINR(lifestyle)} lifestyle). Any active loans or unpaid credit card balances?`,
          chips: getLoanPromptChips(),
        },
      };
    }

    // Tier 2A: Structural positional inference when user enters 3 bare numbers ("29k, 14k, 5k")
    if (
      !hasExplicitBreakdown &&
      parsed.income === null &&
      parsed.monthlySavings === null &&
      parsed.totalExpense === null &&
      parsed.amounts.length >= 3
    ) {
      const [a, b, c] = parsed.amounts.map((x) => x.value);
      nextProfile.takeHomeIncome = a;
      nextProfile.householdBills = b;
      nextProfile.diningSubscriptions = c;
      if (nextProfile.taxSlabAuto !== false) {
        nextProfile.taxSlab = estimateTaxSlab(a, nextProfile.taxRegime).rate;
      }
      nextChatState.stage = 'loans_debt';
      nextChatState.fallbackCount = 0;
      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: `Read that as Income ${formatINR(a)}, Bills ${formatINR(b)}, Lifestyle ${formatINR(c)} (click any pill in the Snapshot Card to adjust). Any active loans or unpaid credit card balances?`,
          chips: getLoanPromptChips(),
        },
      };
    }

    // Tier 2B: Structural 2-number inference when keywords are unclear ("29k and 10k")
    if (
      !hasExplicitBreakdown &&
      parsed.monthlySavings === null &&
      parsed.totalExpense === null &&
      parsed.amounts.length === 2
    ) {
      const first = parsed.income ?? Math.max(parsed.amounts[0].value, parsed.amounts[1].value);
      const second =
        parsed.income !== null
          ? parsed.amounts.find((a) => a.value !== parsed.income)?.value ?? parsed.amounts[1].value
          : Math.min(parsed.amounts[0].value, parsed.amounts[1].value);

      nextProfile.takeHomeIncome = first;
      if (nextProfile.taxSlabAuto !== false) {
        nextProfile.taxSlab = estimateTaxSlab(first, nextProfile.taxRegime).rate;
      }
      const { bills, lifestyle } = splitExpenseEstimate(second);
      nextProfile.householdBills = bills;
      nextProfile.diningSubscriptions = lifestyle;
      nextChatState.lastAmbiguousSecondAmount = second;
      nextChatState.fallbackCount = 0;
      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: `Saved ${formatINR(first)}/mo income. Should I treat ${formatINR(second)} as your total monthly spending or as what you save each month?`,
          chips: ['Treat as spending', 'Treat as savings'],
        },
      };
    }

    // Tier 1: Derive total monthly spending from savings / totalExpense / rest intent
    if (!hasExplicitBreakdown && nextProfile.takeHomeIncome > 0) {
      if (parsed.monthlySavings !== null && parsed.monthlySavings <= nextProfile.takeHomeIncome) {
        const inferredExpense = Math.max(0, nextProfile.takeHomeIncome - parsed.monthlySavings);
        const { bills, lifestyle } = splitExpenseEstimate(inferredExpense);
        nextProfile.householdBills = bills;
        nextProfile.diningSubscriptions = lifestyle;
        updates.push(`Saving ${formatShortINR(parsed.monthlySavings)}/mo`);
        derivedSplitNote = `Estimated spending of ${formatINR(inferredExpense)}/mo (split as ${formatINR(bills)} bills + ${formatINR(lifestyle)} lifestyle, edit anytime in Snapshot). `;
      } else if (parsed.totalExpense !== null && parsed.totalExpense >= 0) {
        const { bills, lifestyle } = splitExpenseEstimate(parsed.totalExpense);
        nextProfile.householdBills = bills;
        nextProfile.diningSubscriptions = lifestyle;
        updates.push(`Expenses ${formatShortINR(parsed.totalExpense)}/mo`);
        derivedSplitNote = `Split ${formatINR(parsed.totalExpense)}/mo as ${formatINR(bills)} bills + ${formatINR(lifestyle)} lifestyle (edit anytime in Snapshot). `;
      } else if (parsed.hasRestExpenseIntent) {
        const remainingPool = Math.max(0, nextProfile.takeHomeIncome);
        const { bills, lifestyle } = splitExpenseEstimate(remainingPool);
        nextProfile.householdBills = bills;
        nextProfile.diningSubscriptions = lifestyle;
        nextChatState.stage = 'loans_debt';
        nextChatState.debtSkipped = false;
        nextChatState.awaitingLoanConfirm = false;
        nextChatState.fallbackCount = 0;
        return {
          nextProfile,
          nextChatState,
          profileCompleted: nextCompleted,
          botMessage: {
            id: `bot-${Date.now()}`,
            role: 'bot',
            text: `Got it, I split it as ${formatINR(bills)} bills + ${formatINR(lifestyle)} lifestyle (adjust anytime in the Snapshot Card). Any active loans or unpaid credit card balances?`,
            chips: getLoanPromptChips(),
          },
        };
      }
    }

    // Tier 2C: Bare single amount
    if (
      parsed.income === null &&
      parsed.bills === null &&
      parsed.lifestyle === null &&
      parsed.monthlySavings === null &&
      parsed.totalExpense === null &&
      parsed.bareAmount !== null
    ) {
      if (!nextProfile.takeHomeIncome) {
        nextProfile.takeHomeIncome = parsed.bareAmount;
        if (nextProfile.taxSlabAuto !== false) {
          nextProfile.taxSlab = estimateTaxSlab(parsed.bareAmount, nextProfile.taxRegime).rate;
        }
        updates.push(`Income ${formatShortINR(parsed.bareAmount)}/mo`);
      } else if (!nextProfile.householdBills) {
        nextProfile.householdBills = parsed.bareAmount;
        updates.push(`Bills ${formatShortINR(parsed.bareAmount)}/mo`);
      } else {
        nextProfile.diningSubscriptions = parsed.bareAmount;
        updates.push(`Lifestyle ${formatShortINR(parsed.bareAmount)}/mo`);
      }
    }

    // Still missing income -> non-blocking fallback after first miss (switch to form button!)
    if (!nextProfile.takeHomeIncome || nextProfile.takeHomeIncome <= 0) {
      nextChatState.fallbackCount = (nextChatState.fallbackCount || 0) + 1;
      const repeated = nextChatState.fallbackCount >= 2;
      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: repeated
            ? "Since this runs offline without an external AI model, I need a number or a quick click to keep going. Pick a salary below or tap Edit as form."
            : 'I still need your monthly take-home salary first (for example: "35k salary, 15k bills, 5k lifestyle" or just "35k").',
          chips: [
            '₹25K salary, ₹10K bills, ₹3K lifestyle',
            '₹35K salary, ₹15K bills, ₹5K lifestyle',
            '₹80K salary, ₹30K bills, ₹10K lifestyle',
          ],
          showSampleButton: true,
          showFormShortcut: repeated,
        },
      };
    }

    // Tier 3: Never loop on "varies / idk / random phrasing" once income is known
    const hasAnySpend =
      parsed.bills !== null ||
      parsed.lifestyle !== null ||
      parsed.monthlySavings !== null ||
      parsed.totalExpense !== null ||
      nextProfile.householdBills > 0 ||
      nextProfile.diningSubscriptions > 0;

    if (!hasAnySpend && !parsed.continueIntent && !parsed.isUncertain) {
      const alreadyAsked = Boolean(nextChatState.askedSpendOnce);
      nextChatState.askedSpendOnce = true;
      if (!alreadyAsked) {
        return {
          nextProfile,
          nextChatState,
          profileCompleted: nextCompleted,
          botMessage: {
            id: `bot-${Date.now()}`,
            role: 'bot',
            text: `Saved ${formatINR(nextProfile.takeHomeIncome)}/mo take-home pay. Roughly how much goes to bills and lifestyle (or how much do you save)?`,
            chips: getSpendChips(nextProfile.takeHomeIncome),
          },
        };
      }
      // Second non-numeric reply: stop nagging, offer clean structured choices + form switch!
      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: 'No problem, I could not read an exact spend split from that wording. Tap a preset, switch to Edit as form, or Continue to loans and edit bills anytime later.',
          chips: [...getSpendChips(nextProfile.takeHomeIncome), 'Continue'],
          showFormShortcut: true,
        },
      };
    }

    // Move to Stage 2 (Conditional Loans & Debt branch)
    nextChatState.stage = 'loans_debt';
    nextChatState.debtSkipped = false;
    nextChatState.awaitingLoanConfirm = false;
    nextChatState.askedSpendOnce = false;
    nextChatState.fallbackCount = 0;
    const prefix = updates.length > 0 ? `Saved (${updates.join(', ')}). ` : '';
    const uncertainNote =
      !hasAnySpend && parsed.isUncertain
        ? 'Okay, leaving bills editable at ₹0 in the Snapshot Card. '
        : '';
    return {
      nextProfile,
      nextChatState,
      profileCompleted: nextCompleted,
      botMessage: {
        id: `bot-${Date.now()}`,
        role: 'bot',
        text: `${prefix}${derivedSplitNote}${uncertainNote}Any active loans (home, education, car, personal) or unpaid credit card balances?`,
        chips: getLoanPromptChips(),
      },
    };
  }

  // 3) STAGE: loans_debt
  if (nextChatState.stage === 'loans_debt') {
    // 3a) Currently collecting an unpaid Credit Card balance
    if (nextChatState.pendingCard) {
      if (parsed.negative) {
        nextChatState.pendingCard = null;
        nextChatState.awaitingLoanConfirm = true;
        nextCompleted = true;
        return {
          nextProfile,
          nextChatState,
          profileCompleted: nextCompleted,
          botMessage: {
            id: `bot-${Date.now()}`,
            role: 'bot',
            text: 'Great, zero unpaid card balance. Want to add another loan or continue to your report?',
            chips: ['Add another loan', 'Continue'],
          },
        };
      }

      const bal = parsed.principal ?? parsed.bareAmount ?? (parsed.amounts[0]?.value ?? null);
      if (bal !== null && bal >= 0) {
        nextProfile.creditCard = {
          ...nextProfile.creditCard,
          revolvingBalance: bal,
          monthlyRatePercent: parsed.rate
            ? parsed.rate > 10
              ? Number((parsed.rate / 12).toFixed(2))
              : parsed.rate
            : nextProfile.creditCard.monthlyRatePercent || 3.5,
        };
        nextChatState.pendingCard = null;
        nextChatState.awaitingLoanConfirm = true;
        nextCompleted = true;
        return {
          nextProfile,
          nextChatState,
          profileCompleted: nextCompleted,
          botMessage: {
            id: `bot-${Date.now()}`,
            role: 'bot',
            text: `Added ${formatINR(bal)} unpaid credit card balance (${nextProfile.creditCard.monthlyRatePercent}%/mo + 18% GST). Add a loan or continue?`,
            chips: ['Add another loan', 'Continue'],
          },
        };
      }

      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: 'How much unpaid balance is carried past your credit card due date right now?',
          chips: ['₹25K balance', '₹50K balance', '₹80K balance', '₹0 (paid in full)'],
        },
      };
    }

    // 3b) Currently filling missing fields of an active pending loan
    if (nextChatState.pendingLoan) {
      if (parsed.negative && !parsed.bareAmount && parsed.bareAmount !== 0) {
        nextChatState.pendingLoan = null;
        nextChatState.awaitingLoanConfirm = nextProfile.loans.length > 0;
        return {
          nextProfile,
          nextChatState,
          profileCompleted: nextCompleted,
          botMessage: {
            id: `bot-${Date.now()}`,
            role: 'bot',
            text: 'Cancelled that loan entry. Anything else to add, or should we continue?',
            chips: ['Add another loan', 'Continue'],
          },
        };
      }

      const loan = { ...nextChatState.pendingLoan };
      const missingBefore = nextMissingLoanField(loan);

      if (parsed.loanType && parsed.loanType !== 'CreditCard') loan.type = parsed.loanType;
      if (parsed.lender) loan.lender = parsed.lender;
      if (parsed.rateType) loan.rateType = parsed.rateType;
      if (parsed.sanctionYear) loan.sanctionYear = parsed.sanctionYear;

      if (parsed.principal !== null) {
        loan.principal = parsed.principal;
      } else if (missingBefore === 'principal' && parsed.bareAmount !== null) {
        loan.principal = parsed.bareAmount;
      } else if (missingBefore === 'principal' && parsed.amounts.length > 0) {
        loan.principal = parsed.amounts[0].value;
      }

      if (parsed.rate !== null) {
        loan.annualRatePercent = parsed.rate;
      } else if (
        missingBefore === 'rate' &&
        /^\s*\d{1,2}(?:\.\d+)?\s*$/.test(parsed.raw)
      ) {
        const bareRate = Number(parsed.raw.trim());
        if (bareRate >= 0 && bareRate <= 60) loan.annualRatePercent = bareRate;
      }

      if (parsed.tenureMonths !== null) {
        loan.remainingMonths = parsed.tenureMonths;
      } else if (parsed.emi !== null) {
        loan.currentEmi = parsed.emi;
      } else if (missingBefore === 'tenure_or_emi' && parsed.bareAmount !== null) {
        loan.currentEmi = parsed.bareAmount;
      }

      const missingAfter = nextMissingLoanField(loan);
      if (missingAfter) {
        nextChatState.pendingLoan = loan;
        const prompt = promptForLoanField(loan, missingAfter);
        return {
          nextProfile,
          nextChatState,
          profileCompleted: nextCompleted,
          botMessage: {
            id: `bot-${Date.now()}`,
            role: 'bot',
            text: prompt.text,
            chips: prompt.chips,
          },
        };
      }

      // All required fields present -> run exact math and save!
      const finalized = finalizePendingLoan(loan, nextProfile);
      if (finalized.error) {
        // Clear bad EMI so user can give tenure or higher EMI
        loan.currentEmi = null;
        loan.remainingMonths = null;
        nextChatState.pendingLoan = loan;
        return {
          nextProfile,
          nextChatState,
          profileCompleted: nextCompleted,
          botMessage: {
            id: `bot-${Date.now()}`,
            role: 'bot',
            text: finalized.error,
            chips: ['10 years left', '15 years left', '20 years left'],
          },
        };
      }

      nextProfile = finalized.nextProfile;
      nextChatState.pendingLoan = null;
      nextChatState.awaitingLoanConfirm = true;
      nextCompleted = true;

      const s = finalized.savedLoan;
      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: `Added ${s.type} loan: ${formatShortINR(s.principal)} at ${s.annualRatePercent}% p.a., ${formatTenureMonths(Math.round(s.remainingTenureYears * 12))} left (EMI ${formatINR(s.currentEmi)}/mo). Add another loan or continue?`,
          chips: ['Add another loan', 'Credit card', 'Continue'],
        },
      };
    }

    // 3c) Waiting for "Add another loan" vs "Continue" vs new loan mention
    if (nextChatState.awaitingLoanConfirm && (parsed.continueIntent || parsed.negative) && !parsed.loanType) {
      nextChatState.stage = 'optimize';
      nextChatState.awaitingLoanConfirm = false;
      nextCompleted = true;
      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          ...buildOptimizeMessage(nextProfile),
        },
      };
    }

    if (parsed.addAnotherLoan && !parsed.loanType) {
      nextChatState.awaitingLoanConfirm = false;
      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: 'Sure, which loan would you like to add next? You can share all details in one line (e.g. "Car loan 6L at 9.2% for 5 years").',
          chips: ['Home loan', 'Education loan', 'Car loan', 'Personal loan', 'Credit card'],
        },
      };
    }

    // Explicit "No loans" / "debt free" -> skip all loan questions directly to Step 3!
    if ((parsed.negative || parsed.continueIntent) && !parsed.loanType) {
      nextChatState.stage = 'optimize';
      nextChatState.debtSkipped = nextProfile.loans.length === 0 && (nextProfile.creditCard?.revolvingBalance || 0) === 0;
      nextChatState.awaitingLoanConfirm = false;
      nextCompleted = true;
      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          ...buildOptimizeMessage(nextProfile),
        },
      };
    }

    // User mentioned a Credit Card
    if (parsed.loanType === 'CreditCard') {
      const bal = parsed.principal ?? parsed.amounts[0]?.value ?? null;
      if (bal !== null) {
        nextProfile.creditCard = {
          ...nextProfile.creditCard,
          revolvingBalance: bal,
          monthlyRatePercent: parsed.rate
            ? parsed.rate > 10
              ? Number((parsed.rate / 12).toFixed(2))
              : parsed.rate
            : 3.5,
        };
        nextChatState.awaitingLoanConfirm = true;
        nextCompleted = true;
        return {
          nextProfile,
          nextChatState,
          profileCompleted: nextCompleted,
          botMessage: {
            id: `bot-${Date.now()}`,
            role: 'bot',
            text: `Saved ${formatINR(bal)} unpaid credit card balance. Add another loan or continue?`,
            chips: ['Add another loan', 'Continue'],
          },
        };
      }
      nextChatState.pendingCard = { revolvingBalance: null, monthlyRatePercent: 3.5 };
      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: 'How much unpaid balance is carried past your credit card due date?',
          chips: ['₹25K balance', '₹50K balance', '₹80K balance', '₹0 (paid in full)'],
        },
      };
    }

    // User mentioned a Loan type (Home, Education, Car, Personal)
    if (parsed.loanType) {
      const loan = {
        type: parsed.loanType,
        principal: parsed.principal ?? (parsed.amounts.length > 0 ? parsed.amounts[0].value : null),
        annualRatePercent: parsed.rate,
        remainingMonths: parsed.tenureMonths,
        currentEmi: parsed.emi,
        lender: parsed.lender,
        rateType: parsed.rateType || 'Floating',
        sanctionYear: parsed.sanctionYear || 2026,
      };
      const missing = nextMissingLoanField(loan);
      if (missing) {
        nextChatState.pendingLoan = loan;
        const prompt = promptForLoanField(loan, missing);
        return {
          nextProfile,
          nextChatState,
          profileCompleted: nextCompleted,
          botMessage: {
            id: `bot-${Date.now()}`,
            role: 'bot',
            text: prompt.text,
            chips: prompt.chips,
          },
        };
      }

      const finalized = finalizePendingLoan(loan, nextProfile);
      if (finalized.error) {
        loan.currentEmi = null;
        loan.remainingMonths = null;
        nextChatState.pendingLoan = loan;
        return {
          nextProfile,
          nextChatState,
          profileCompleted: nextCompleted,
          botMessage: {
            id: `bot-${Date.now()}`,
            role: 'bot',
            text: finalized.error,
            chips: ['10 years left', '15 years left', '20 years left'],
          },
        };
      }

      nextProfile = finalized.nextProfile;
      nextChatState.awaitingLoanConfirm = true;
      nextCompleted = true;
      const s = finalized.savedLoan;
      return {
        nextProfile,
        nextChatState,
        profileCompleted: nextCompleted,
        botMessage: {
          id: `bot-${Date.now()}`,
          role: 'bot',
          text: `Added ${s.type} loan: ${formatShortINR(s.principal)} at ${s.annualRatePercent}% p.a., ${formatTenureMonths(Math.round(s.remainingTenureYears * 12))} left (EMI ${formatINR(s.currentEmi)}/mo). Add another loan or continue?`,
          chips: ['Add another loan', 'Credit card', 'Continue'],
        },
      };
    }

    // Fallback: unclear utterance in loans stage
    return {
      nextProfile,
      nextChatState,
      profileCompleted: nextCompleted,
      botMessage: {
        id: `bot-${Date.now()}`,
        role: 'bot',
        text: 'Pick a debt type below, say "No loans", or type details like "Home loan 40L at 8.6% for 15 yrs".',
        chips: getLoanPromptChips(),
      },
    };
  }

  // 4) STAGE: optimize (allow adding a loan or making inline edits seamlessly!)
  if (parsed.addAnotherLoan || parsed.loanType) {
    nextChatState.stage = 'loans_debt';
    nextChatState.debtSkipped = false;
    return processChatTurn({
      text,
      profile: nextProfile,
      chatState: nextChatState,
      profileCompleted: nextCompleted,
    });
  }

  if (updates.length > 0) {
    return {
      nextProfile,
      nextChatState,
      profileCompleted: nextCompleted,
      botMessage: {
        id: `bot-${Date.now()}`,
        role: 'bot',
        text: `Updated: ${updates.join(', ')}.`,
        chips: [],
        showOptimizeActions: true,
      },
    };
  }

  // Keep the open chat responsive after intake. This app runs entirely in the
  // browser, so handle common small talk locally and make the fallback refer
  // to the user's actual message instead of replaying the same canned prompt.
  const conversationalText = String(text || '').trim();
  let conversationalReply = '';

  if (/^(hi|hello|hey|good morning|good afternoon|good evening)[!. ]*$/i.test(conversationalText)) {
    conversationalReply = 'Hi! What would you like to work on? You can ask about your cash flow, update a profile number, or explore a loan option.';
  } else if (/^(thanks|thank you|thx|cheers)[!. ]*$/i.test(conversationalText)) {
    conversationalReply = 'You’re welcome. What would you like to look at next?';
  } else if (/^(who are you|what can you do|help|what do you do)[?.! ]*$/i.test(conversationalText)) {
    conversationalReply = 'I can update the financial details in this profile and show cash flow, loan, and prepayment tools. For example, try “salary is 60k” or “add car loan”.';
  } else if (/^(bye|goodbye|see you)[!. ]*$/i.test(conversationalText)) {
    conversationalReply = 'Take care! Your profile stays saved in this browser, so you can come back to it later.';
  }

  if (conversationalReply) {
    return {
      nextProfile,
      nextChatState,
      profileCompleted: nextCompleted,
      botMessage: {
        id: `bot-${Date.now()}`,
        role: 'bot',
        text: conversationalReply,
        chips: [],
        showOptimizeActions: true,
      },
    };
  }

  return {
    nextProfile,
    nextChatState,
    profileCompleted: nextCompleted,
    botMessage: {
      id: `bot-${Date.now()}`,
      role: 'bot',
      text: `I’ve got “${conversationalText.slice(0, 100)}”, but I couldn’t map it to a profile change or a chat action. You can ask a question, or describe a financial update like “salary is 60k”.`,
      chips: [],
      showOptimizeActions: true,
    },
  };
}
