import { parseFinancialMessage } from './chatParser.js';
import { estimateTaxSlab } from './taxEstimator.js';
import { computeEMI, inferMonthsFromEMI, formatINR, formatShortINR, formatTenureMonths } from './financeMath.js';

import { goals, monthlyReview } from './aiHelper.js';

export const CHAT_STAGES = [
  { id: 'income_spend', label: 'Monthly budget' },
  { id: 'loans_debt', label: 'Debt' },
  { id: 'cash', label: 'Savings' },
  { id: 'goal', label: 'Goal' },
  { id: 'optimize', label: 'Review' },
];

export const INITIAL_CHAT_STATE = { stage: 'income_spend', pendingLoan: null, pendingCard: null };
const incomePrompt = 'How much reaches your account each month after tax? If it varies, a typical month is fine.';
const cashPrompt = 'How much money could you access today for an emergency? Leave out credit limits and locked deposits.';
const goalPrompt = 'What would you like your money to do first?';
const followUps = ['Where could I cut back?', 'Compare schemes', 'Change goal', 'Update savings', 'Add loan'];

export function createWelcomeMessages() {
  return [{
    id: 'msg-welcome', role: 'bot',
    text: 'Let’s work out where your money goes and what you can set aside. ' + incomePrompt,
    chips: ['Start profile', 'My income varies'],
  }];
}

function readGoal(text) {
  if (/retire|pension|long.term|wealth/i.test(text)) return goals[3];
  if (/debt|prepay|pay off|repay/i.test(text)) return goals[4];
  if (/emergency|buffer|safety/i.test(text)) return goals[0];
  if (/five|5\s*(yr|year)/i.test(text)) return goals[2];
  if (/within|short.term|one year|next year|months?|1 year/i.test(text)) return goals[1];
}

export function processChatTurn({ text, profile, chatState, profileCompleted = false }) {
  text = text.trim();
  const p = structuredClone(profile);
  const state = { ...chatState };
  // Preserve a loan given in an introduction without counting its balance as income.
  if (state.stage === 'income_spend') {
    const first = text.match(/\b(?:my name is|i['’]m|i am|this is)\s+([A-Za-z]{2,25})\b/i)?.[1];
    if (first && !/^(an|from|earning|working|looking|new|here|trying|paid|self|salaried|student|freelancer|making|having|not|currently)$/i.test(first)) p.firstName=first;
    const age = text.match(/\b(?:age[d]?|i['’]m|i am)\s+(\d{2})\b(?!\s*(k|l|lakh|thousand|crore))/i);
    if (age && !p.age) p.age=Number(age[1]);
    const debt = text.match(/(?:₹?\s*[\d,.]+\s*(?:lakh[s]?|lac[s]?|k|l|cr)?\s+)?(?:sbi\s+|hdfc\s+|icici\s+)?(?:(?:home|personal|car|education|housing|student|vehicle)\s+loan|mortgage|credit card debt)\b/i);
    if (debt && !/\bno\s*$/i.test(text.slice(0,debt.index))) {
      const tail = text.slice(debt.index);
      const boundary = tail.search(/(?:,|\band\b)\s*(?:i\s+)?(?:spend|earn|salary|income|expenses|bills|rent)\b/i);
      state.introDebt = boundary<0 ? tail : tail.slice(0,boundary);
      text = text.slice(0,debt.index) + (boundary<0 ? '' : tail.slice(boundary));
    }
  }
  if (state.stage === 'loans_debt' && !state.pendingLoan && !state.pendingCard &&
      /\b(?:no|none|don['’]?t have|do not have|haven['’]?t got)\b.*\b(?:loans?|debts?|cards?|emis?)\b/i.test(text) &&
      !/\d|\bbut\b/i.test(text)) text = 'No loans';
  const parsed = parseFinancialMessage(text);
  const reply = (message, chips = [], stage = state.stage) => ({
    nextProfile: p, nextChatState: { ...state, stage },
    profileCompleted: profileCompleted || stage === 'optimize',
    botMessage: { role: 'bot', id: 'bot-' + Date.now(), text: message, chips, showOptimizeActions: stage === 'optimize' },
  });
  const finish = () => reply('Your review is ready. Add a few optional details to check for benefits.', followUps, 'optimize');
  const askGoal = () => reply(goalPrompt, [...goals, 'Skip'], 'goal');
  if (state.stage === 'cash') {
    if (parsed.bareAmount !== null) {
      p.assets.savingsCash = parsed.bareAmount;
      p.cashUnknown = false;
    } else if (/^(none|nothing|no|zero|no savings)$/i.test(text)) {
      p.assets.savingsCash = 0;
      p.cashUnknown = false;
    } else if (parsed.continueIntent || parsed.isUncertain) p.cashUnknown = true;
    else return reply(cashPrompt, ['None', 'Skip']);
    return askGoal();
  }
  if (state.stage === 'goal') {
    const goal = readGoal(text);
    if (!goal && !parsed.continueIntent) return reply('When might you need the money? Pick the closest fit.', [...goals, 'Skip']);
    p.goal = goal || '';
    return finish();
  }

  if (state.stage === 'income_spend') {
    if (/\b(annual|yearly|per year|lpa|ctc|per annum)\b/i.test(text))
      return reply('A yearly package can include bonuses and deductions. What is your usual monthly take home amount?');
    if (/\b(no loans?|debt.free|no debt)\b/i.test(text) && !/\bbut\b/i.test(text)) state.noDebt = true;
    if (/^(?:i have )?(?:no income|zero income|no salary|0)$/i.test(text) && !p.takeHomeIncome && !state.zeroIncome)
      state.zeroIncome = true;
    const amounts = parsed.amounts.map(a => a.value);
    const unlabelled = [parsed.income, parsed.bills, parsed.lifestyle, parsed.totalExpense, parsed.monthlySavings].every(n => n === null);
    let { income, bills, lifestyle, totalExpense } = parsed;
    const bare = unlabelled && !parsed.loanType ? parsed.bareAmount : null;
    if (state.lastAmbiguousSecondAmount != null && /^treat as/i.test(text)) {
      if (/savings/i.test(text)) parsed.monthlySavings = state.lastAmbiguousSecondAmount;
      else totalExpense = state.lastAmbiguousSecondAmount;
      state.lastAmbiguousSecondAmount = null;
    } else if (unlabelled && !parsed.loanType && amounts.length === 3) {
      [income, bills, lifestyle] = amounts;
    } else if (unlabelled && !parsed.loanType && amounts.length === 2) {
      if (p.takeHomeIncome) [bills, lifestyle] = amounts;
      else {
        income = amounts[0];
        state.lastAmbiguousSecondAmount = amounts[1];
      }
    } else if (bare !== null) {
      if (!p.takeHomeIncome && !state.zeroIncome) income = bare;
      else if (!state.hasBills && !p.householdBills) bills = bare;
      else lifestyle = bare;
    }
    if (income !== null && income > 0) {
      p.takeHomeIncome = income;
      if (p.taxSlabAuto !== false) p.taxSlab = estimateTaxSlab(income, p.taxRegime).rate;
    }
    if (bills !== null) { p.householdBills = bills; state.hasBills = true; }
    if (lifestyle !== null) { p.diningSubscriptions = lifestyle; state.hasFlex = true; }
    if (!p.takeHomeIncome && !state.zeroIncome) {
      const name = text.match(/(?:my name is|i['’]m|i am|this is)\s+([A-Z][a-z]{1,20})\b/i)?.[1];
      const greeting = name && !/^(a|an|from|earning|working|looking|new|here|trying|paid|self|salaried|student|freelancer)$/i.test(name)
        ? `Hi ${name}. ` : 'Let’s start with income. ';
      return reply(parsed.isUncertain ? 'Try averaging your last three monthly deposits. What does that come to after tax?' : greeting + incomePrompt);
    }
    if (amounts.length && !/^treat as/i.test(text) && !(unlabelled && amounts.length === 2))
      state.lastAmbiguousSecondAmount = null;
    if (state.lastAmbiguousSecondAmount != null)
      return reply(`Is ${formatINR(state.lastAmbiguousSecondAmount)} your monthly spending or savings?`, ['Treat as spending', 'Treat as savings']);
    if (bills === null && lifestyle === null && parsed.monthlySavings !== null && parsed.monthlySavings <= p.takeHomeIncome)
      totalExpense = p.takeHomeIncome - parsed.monthlySavings;
    if (totalExpense !== null && bills === null && lifestyle === null) {
      p.householdBills = totalExpense;
      p.diningSubscriptions = 0;
      p.combinedSpend = true;
    }
    if (!p.combinedSpend && !state.hasBills && !p.householdBills)
      return reply(`I’ve got ${formatINR(p.takeHomeIncome)} a month. How much goes to essentials like rent, groceries and utilities? Leave out EMIs. You can also say “30k total expenses”.`);
    if (!p.combinedSpend && !state.hasFlex && !p.diningSubscriptions) {
      if (/^(no|none|nothing|zero)$/i.test(text) || parsed.continueIntent) state.hasFlex = true;
      else return reply('What else do you spend on eating out, shopping and subscriptions each month? Count only amounts outside those bills.', ['₹0']);
    }
    const summary = `That’s ${formatINR(p.householdBills + p.diningSubscriptions)} in monthly spending. `;
    if (state.introDebt) {
      const debtText=state.introDebt;
      delete state.introDebt;
      const turn=processChatTurn({text:debtText,profile:p,chatState:{...state,stage:'loans_debt'},profileCompleted});
      turn.botMessage.text=summary + turn.botMessage.text;
      return turn;
    }
    if (state.noDebt) return reply(summary + cashPrompt, ['None', 'Skip'], 'cash');
    return reply(summary + 'Any loans or unpaid card balances? If a payment is already in your spending total, remove it there before adding it here.', getLoanPromptChips(), 'loans_debt');
  }

  if (state.stage === 'optimize') {
    if (/change goal|edit goal/i.test(text)) return askGoal();
    if (/update savings|change savings/i.test(text)) return reply(cashPrompt, ['None', 'Skip'], 'cash');
    const review = monthlyReview(p);
    if (/schemes?|invest|where.*put|ppf|nsc|deposit/i.test(text) && !parsed.isCorrection)
      return reply('Compare the terms below with when you’ll need the cash. The rates link opens the official government table.', followUps);
    if (/cut back|waste|leak|overspend|cut down|reduce spending/i.test(text))
      return reply(review.spending, followUps);
    if (/how much.*(earn|income|salary|make)/i.test(text))
      return reply('Your take home pay is ' + formatINR(p.takeHomeIncome) + ' per month, or ' + formatINR(12 * p.takeHomeIncome) + ' over twelve similar months.', followUps);
    if (/^(how|what|should|can|where|why)\b|plan|prepay|report|summary|\?$/i.test(text))
      return reply(`Your monthly balance before card repayments is ${formatINR(review.left)}. ${review.action}`, followUps);
    if (!parsed.loanType && !parsed.addAnotherLoan && !parsed.isCorrection && !parsed.taxRegime &&
        [parsed.income, parsed.bills, parsed.lifestyle].every(n => n === null))
      return reply('I can compare schemes, check spending or update a figure. Try “salary is 65k” or choose a question below.', [...followUps, 'Update savings']);
    if (parsed.bills !== null || parsed.lifestyle !== null) p.combinedSpend = false;
  }

  const result = debtOrEdit({ text, profile: p, chatState: state, profileCompleted });
  if (result.nextChatState.stage === 'optimize') {
    if (!profileCompleted && state.stage === 'loans_debt') {
      result.nextChatState.stage = 'cash';
      result.botMessage = { ...reply(cashPrompt, ['None', 'Skip']).botMessage };
    } else {
      result.botMessage.chips = followUps;
      result.botMessage.showOptimizeActions = true;
    }
  }
  result.profileCompleted = profileCompleted || result.nextChatState.stage === 'optimize';
  return result;
}

function getLoanPromptChips() {
  return ['No loans', 'Home loan', 'Education loan', 'Car loan', 'Personal loan', 'Credit card'];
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
    lender: loan.lender || 'Unspecified Lender',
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

function debtOrEdit({ text, profile, chatState, profileCompleted }) {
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

  if (parsed.income !== null && !parsed.loanType) {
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
          text: 'Your debt details are up to date.',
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
          text: 'Your debt details are up to date.',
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
    return debtOrEdit({
      text,
      profile: nextProfile,
      chatState: nextChatState,
      profileCompleted: nextCompleted,
    });
  }

  return {
    nextProfile, nextChatState, profileCompleted,
    botMessage: { id: 'bot-' + Date.now(), role: 'bot', text: updates.join(', ') || 'Review your numbers below.' },
  };
}
