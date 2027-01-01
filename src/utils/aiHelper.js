import { cardTotals } from './cards.js';
import { computeCashflowSnapshot, formatINR as money } from './financeEngine.js';

export const rateSource = 'https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=132';
export const published = { quarter: '2026-Q4', td: 6.9, rd: 6.7, ppf: 7.1, nsc: 7.7 };
export const goals = ['Emergency fund', 'Within a year', 'Five years', 'Retirement', 'Pay off debt'];

export function quarter(date = new Date()) {
  const ist = new Date(date.getTime() + 330 * 60000);
  return ist.getUTCFullYear() + '-Q' + (1 + Math.floor(ist.getUTCMonth() / 3));
}

export function monthlyReview(profile) {
  const s = computeCashflowSnapshot(profile);
  const premium = Math.round(s.annualInsurancePremium / 12);
  const left = s.monthlySurplus - premium;
  const card = cardTotals(profile).revolvingBalance;
  const interest = Math.round(card * cardTotals(profile).monthlyRatePercent / 100);
  const cash = profile.assets.savingsCash;
  const target = 3 * (profile.householdBills + s.totalLoanEmi + premium);
  const gap = Math.max(0, target - cash);
  const flex = profile.diningSubscriptions;
  const trim = Math.round(flex / 10);
  const goal = profile.goal;
  const spending = profile.combinedSpend
    ? 'You gave one spending total. Separate essentials from optional purchases before deciding what to cut.'
    : flex > 0
      ? `You listed ${money(flex)} for flexible spending. If you find 10% you could skip, that frees ${money(trim)} a month or ${money(trim * 12)} a year. Check recurring charges first.`
      : 'No optional spending was listed. Check your last statement for unused renewals before assuming there is anything to cut.';
  const cost = card > 0
    ? `At ${cardTotals(profile).monthlyRatePercent}% a month, ${money(card)} on the card could cost about ${money(interest)} in one month before fees and tax. Check the rate against your statement. `
    : '';
  let action;
  if (left <= 0) {
    action = left < 0 ? `Close the ${money(-left)} monthly gap before committing to a deposit.`
      : 'There is no room for a new deposit this month. Review recurring bills first.';
  } else if (card > 0) {
    action = `Keep essentials and minimum payments covered. Up to ${money(Math.min(card, left))} could go toward the card this month before starting a deposit.`;
  } else if (goal === 'Pay off debt' && profile.loans.length) {
    const loan = [...profile.loans].sort((a,b) => b.annualRatePercent - a.annualRatePercent)[0];
    action = `Compare an extra payment on your ${loan.type.toLowerCase()} loan (${loan.annualRatePercent}%) with keeping cash available. Check your lender’s prepayment terms first.`;
  } else if (gap && !profile.cashUnknown) {
    action = `Three months of bills, premiums and EMIs would be ${money(target)}. You’re ${money(gap)} short. Setting aside ${money(Math.min(gap, left))} a month would close that gap in about ${Math.ceil(gap / left)} month(s). Keep this money easy to withdraw.`;
  } else if (profile.cashUnknown || goal === 'Emergency fund' || goal === 'Within a year') {
    action = 'Keep money for emergencies and upcoming expenses accessible. Check what you already have in cash before locking any of it away.';
  } else {
    action = `If this month is typical, setting aside half the balance would give you ${money(Math.floor(left / 2) * 12)} in a year before interest. Check irregular expenses first.`;
  }
  const options = {
    td: ['Post Office Time Deposit', 'One lump sum for a full year. Check the withdrawal terms if your date could change.'],
    rd: ['Post Office Recurring Deposit', 'Monthly deposits over five years. Compare this if your income is predictable.'],
    nsc: ['National Savings Certificate', 'A lump sum held for five years. Early access is limited.'],
    ppf: ['Public Provident Fund', 'An account with a term of 15 years. Rates can change during the term.'],
  };
  const order = goal === 'Retirement' ? ['ppf','rd','nsc','td']
    : goal === 'Five years' ? ['rd','nsc','td','ppf'] : ['td','rd','nsc','ppf'];
  return {
    left, premium, spending: cost + spending, action,
    rows: [['Take home pay', profile.takeHomeIncome], [profile.combinedSpend ? 'Combined spending' : 'Essential bills', profile.householdBills],
      ...(!profile.combinedSpend ? [['Flexible spending', flex]] : []),
      ['Loan EMIs', s.totalLoanEmi], ['Additional card purchases', cardTotals(profile).monthlySpend],
      ['Annual premiums ÷ 12', premium]],
    schemes: order.map(key => [key, ...options[key]]),
  };
}

