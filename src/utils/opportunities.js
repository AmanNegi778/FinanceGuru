import { cardTotals } from './cards.js';
import { calculateEMI, computeCashflowSnapshot, simulateAmortization, formatINR as rs } from './financeEngine.js';
import { monthlyReview } from './aiHelper.js';

export function loanCase(loan, extra = 0, quote = loan.annualRatePercent, fees = 0) {
  const { principal: balance, annualRatePercent: rate, remainingTenureYears: years } = loan;
  const base = simulateAmortization(balance, rate, years);
  const faster = simulateAmortization(balance, rate, years, { extraMonthly: extra });
  const change = simulateAmortization(balance, quote, years);
  const interest = balance * rate / 1200;
  const principal = Math.min(balance, Math.max(0, base.rawBaseEmi - interest));
  const paid = Math.min(extra, balance - principal);
  const difference = base.rawBaseEmi - change.rawBaseEmi;
  const recovery = difference > 0 ? Math.ceil(fees / difference) : Infinity;
  return {
    base, faster, interest, principal, paid,
    saved: base.totalInterest - faster.totalInterest,
    earlier: base.months - faster.months,
    closing: Math.round(balance - principal - paid),
    change, recovery, net: base.totalInterest - change.totalInterest - fees,
  };
}

export function matches({ age, daughter }) {
  const items = [];
  const add = (title, reason, link) => items.push({ title, reason, link });
  if (age >= 18 && age <= 50)
    add('PMJJBY · life cover', 'Your age falls in the 18 to 50 entry band. Ask a participating bank or post office about enrolment, nomination, exclusions and automatic debit consent.', 'https://jansuraksha.gov.in/Files/PMJJBY/English/Rules.pdf');
  if (age >= 18 && age <= 70)
    add('PMSBY · accident cover', 'Your age falls in the 18 to 70 band. Check existing cover and participating account status before authorising an annual debit.', 'https://jansuraksha.gov.in/Files/PMSBY/ENGLISH/Rules.pdf');
  if (age >= 60)
    add('Senior Citizens’ Savings Scheme', 'You meet the usual age threshold of 60. Check deposit limits and early closure terms with the accounts office.', 'https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=168');
  if (daughter)
    add('Sukanya Samriddhi Account', 'You indicated a daughter under ten. Check guardian and account limits and bring her birth certificate to a participating branch.', 'https://www.nsiindia.gov.in/InternalPage.aspx?Id_Pk=171');
  return items;
}

export function analyse(p) {
  const s = computeCashflowSnapshot(p);
  const review = monthlyReview(p);
  const essential = s.householdBills + s.totalLoanEmi + review.premium;
  const gap = Math.max(0, essential * 3 - s.savingsCash);
  const available = Math.max(0, review.left);
  const ideas = [];
  const add = (id, title, detail, impact, page, extra = {}) =>
    ideas.push({ id, title, detail, impact, page, ...extra });
  if (review.left < 0) add('shortfall','Close the monthly shortfall','Review optional charges before taking on another commitment.',rs(-review.left) + ' / month','protection');
  if (s.cardRevolving) {
    const cost = s.cardRevolving * cardTotals(p).monthlyRatePercent / 100;
    add('card','Check the revolving card balance',`${rs(s.cardRevolving)} carried for one month at ${cardTotals(p).monthlyRatePercent}% could cost this much before taxes and fees. Confirm the rate and minimum due on your statement.`,rs(cost) + ' interest / month','cards');
  }
  if (p.cashUnknown || gap) add('cash','Check your emergency reserve',p.cashUnknown ? 'Enter accessible cash to estimate your runway.' : 'Illustrative gap to three months of bills, premiums and EMIs. Include essential card charges separately.',p.cashUnknown ? 'Cash unknown' : rs(gap) + ' gap','protection');
  for (const [i,r] of (p.recurring || []).entries()) {
    add('repeat-'+r.label+'-'+r.debit+'-'+i,'Check a repeated charge · '+r.label,
      'The same debit appeared in '+r.months+' different months. Confirm whether you still use it and check cancellation terms. Count it only once in your budget.',
      rs(r.debit)+' per charge','actions');
  }
  if (!p.recurring?.length && p.diningSubscriptions > 0 && !p.combinedSpend) {
    const cut = Math.round(p.diningSubscriptions * .1);
    if (cut) add('spend','Review recurring expenses',`If you find 10% of ${rs(p.diningSubscriptions)} in flexible spending you can skip, that frees ${rs(cut * 12)} over twelve months. Check renewals first.`,rs(cut) + ' / month','actions',{ baseline: p.diningSubscriptions, cut });
  }
  const loans = s.enrichedLoans.filter(l => l.principal > 0 && l.totalMonths > 0);
  for (const l of [...loans].sort((a,b) => b.annualRatePercent - a.annualRatePercent)) {
    const amount = Math.min(2000,Math.max(0,available-cardTotals(p).minimum));
    const calc = loanCase(l,amount);
    if (amount && calc.saved > 0)
      add('loan-' + l.id,`Pay extra on your ${l.type.toLowerCase()} loan`,`${rs(amount)} more each month could shorten repayment by ${calc.earlier} months at ${l.annualRatePercent}%. Confirm that extra payments reduce principal. Check more expensive debt and reserves first.`,rs(calc.saved) + ' lifetime interest','loans',{ loanId:l.id, amount });
    add('quote-' + l.id,`Request a rate review · ${l.lender}`,`Compare a written offer with the current ${l.annualRatePercent}% rate on your ${l.type.toLowerCase()} loan, including conversion and transfer fees.`,'Quote needed','loans',{ loanId:l.id });
  }
  const benefits = matches(p);
  if (benefits.length) add('benefit','Check government benefits','Confirm account, age and documentary requirements before applying.',benefits.length + ' possible matches','benefits');
  if (available) add('compare','Compare uses for your surplus','See the balance between ready cash, reducing debt and saving for a goal.',rs(available) + ' before card dues','grow');
  if (!benefits.length) add('screen','Find potential benefits','Screen by age and family details or search government programmes by state.','Check criteria','benefits');
  return { ...s, ...review, essential, gap, available, loans, ideas, benefits };
}

// Same monthly budget over one horizon. Reinvest freed EMIs and partial final payments.
export function comparePaths(loan, amount, years, netRate) {
  const r = (1 + netRate / 100) ** (1/12) - 1;
  const emi = loan ? calculateEMI(loan.principal,loan.annualRatePercent,loan.remainingTenureYears) : 0;
  function path(prepay, yieldRate) {
    let debt = loan?.principal || 0, assets = 0;
    for (let i=0; i<years*12; i++) {
      debt *= 1 + (loan?.annualRatePercent || 0) / 1200;
      const pay = Math.min(debt, emi + (prepay ? amount : 0));
      debt -= pay;
      assets = assets * (1 + yieldRate) + emi + amount - pay;
    }
    return { assets: Math.round(assets), debt: Math.round(debt), net: Math.round(assets-debt) };
  }
  return [path(false,0), path(false,r), path(true,r)];
}

export function stress(p, loss, shock, hike, months) {
  const s = analyse(p);
  const extra = s.loans.reduce((sum,l) => sum + (l.rateType === 'Fixed' ? 0 :
    Math.round(calculateEMI(l.principal,l.annualRatePercent+hike,l.remainingTenureYears)) - l.monthlyEmi),0);
  const balance = Math.round(s.left - s.takeHomeIncome*loss/100 - extra);
  return { balance, extra, after: p.cashUnknown ? null : s.savingsCash - shock + months*balance };
}

export function verify(action, value) {
  if (value === '' || value == null || !Number.isFinite(+value) || +value < 0) return null;
  const delta = Math.round(+value - action.expected);
  return { actual: +value, delta, matched: action.cut ? delta <= 0 : Math.abs(delta) <= 2 };
}

export function statementBalance(csv) {
  const lines = csv.trim().split(/\r?\n/);
  if (lines.length !== 2) return null;
  const parts = line => line.split(',').map(s => s.trim().replace(/^"|"$/g,''));
  const headers = parts(lines[0]);
  const index = headers.findIndex(s => /^(closing[ _]principal|outstanding[ _]principal|principal[ _]balance)$/i.test(s));
  const values = parts(lines[1]);
  if (index < 0 || headers.length !== values.length || !/^\d+(\.\d{1,2})?$/.test(values[index])) return null;
  return Number(values[index]);
}
