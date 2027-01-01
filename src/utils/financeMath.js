import { cardTotals } from './cards.js';
/**
 * Pure deterministic financial & loan amortization math for intake, live snapshot,
 * and quick prepayment previews. Zero external dependencies or API calls.
 */

export function safeNum(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function formatINR(value, maximumFractionDigits = 0) {
  const n = safeNum(value, 0);
  const abs = Math.abs(n);
  const str = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits,
    minimumFractionDigits: maximumFractionDigits > 0 ? maximumFractionDigits : 0,
  }).format(abs);
  return n < 0 ? `-${str}` : str;
}

export function formatShortINR(value) {
  const n = safeNum(value, 0);
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2).replace(/\.00$/, '')}Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(abs % 100000 === 0 ? 0 : 1)}L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(abs % 1000 === 0 ? 0 : 1)}K`;
  return `${sign}₹${Math.round(abs)}`;
}

export function formatTenureMonths(totalMonths) {
  const m = Math.max(0, Math.round(safeNum(totalMonths, 0)));
  if (m === 0) return '0 mo';
  const yrs = Math.floor(m / 12);
  const rem = m % 12;
  if (yrs === 0) return `${rem} mo`;
  if (rem === 0) return `${yrs} yr${yrs === 1 ? '' : 's'}`;
  return `${yrs}y ${rem}m`;
}

/**
 * Standard reducing-balance EMI calculation.
 * Handles rate === 0, principal <= 0, and remainingMonths <= 0 cleanly.
 */
export function computeEMI(principal, annualInterestRate, remainingMonths) {
  const P = Math.max(0, safeNum(principal, 0));
  const n = Math.max(0, Math.round(safeNum(remainingMonths, 0)));
  const annual = Math.max(0, safeNum(annualInterestRate, 0));

  if (P <= 0 || n <= 0) return 0;
  if (annual === 0) return P / n;

  const r = annual / 12 / 100;
  const pow = Math.pow(1 + r, n);
  if (!Number.isFinite(pow) || pow <= 1) return P / n;
  return (P * r * pow) / (pow - 1);
}

/**
 * Infer remaining months when balance, annual rate, and current EMI are provided.
 * Detects non-amortizing EMIs (EMI <= balance * r) safely.
 */
export function inferMonthsFromEMI(principal, annualInterestRate, monthlyEmi) {
  const P = Math.max(0, safeNum(principal, 0));
  const emi = Math.max(0, safeNum(monthlyEmi, 0));
  const annual = Math.max(0, safeNum(annualInterestRate, 0));

  if (P <= 0) {
    return { ok: true, months: 0, minInterestOnlyEmi: 0 };
  }
  if (emi <= 0) {
    return { ok: false, reason: 'invalid_emi', months: 0, minInterestOnlyEmi: 0 };
  }
  if (annual === 0) {
    return { ok: true, months: Math.ceil(P / emi), minInterestOnlyEmi: 0 };
  }

  const r = annual / 12 / 100;
  const firstMonthInterest = P * r;

  if (emi <= firstMonthInterest) {
    return {
      ok: false,
      reason: 'non_amortizing',
      months: Infinity,
      minInterestOnlyEmi: Math.ceil(firstMonthInterest),
    };
  }

  const n = Math.log(emi / (emi - firstMonthInterest)) / Math.log(1 + r);
  if (!Number.isFinite(n) || n <= 0) {
    return {
      ok: false,
      reason: 'non_amortizing',
      months: Infinity,
      minInterestOnlyEmi: Math.ceil(firstMonthInterest),
    };
  }

  return {
    ok: true,
    months: Math.max(1, Math.ceil(n)),
    minInterestOnlyEmi: Math.ceil(firstMonthInterest),
  };
}

/**
 * Deterministic loan amortization & prepayment simulator.
 */
export function simulatePrepayment(
  principal,
  annualInterestRate,
  remainingMonths,
  extraMonthlyPrincipal = 0,
  monthlyLeft = Infinity
) {
  const P = Math.max(0, safeNum(principal, 0));
  const n = Math.max(0, Math.round(safeNum(remainingMonths, 0)));
  const annual = Math.max(0, safeNum(annualInterestRate, 0));
  const extra = Math.max(0, safeNum(extraMonthlyPrincipal, 0));
  const r = annual / 12 / 100;

  if (P <= 0 || n <= 0) {
    return {
      ok: true,
      baseEmi: 0,
      baseMonths: 0,
      newMonths: 0,
      monthsSaved: 0,
      baseInterest: 0,
      newInterest: 0,
      interestSaved: 0,
      exceedsSurplus: false,
    };
  }

  const baseEmi = computeEMI(P, annual, n);

  const run = (addExtra) => {
    let balance = P;
    let totalInterest = 0;
    let months = 0;
    const maxMonths = Math.max(n + 240, 1200);
    while (balance > 0.5 && months < maxMonths) {
      months += 1;
      const interest = balance * r;
      let princ = baseEmi - interest + addExtra;
      if (princ <= 0) {
        return { ok: false, months: Infinity, totalInterest: Infinity };
      }
      if (princ >= balance) {
        princ = balance;
        balance = 0;
      } else {
        balance -= princ;
      }
      totalInterest += interest;
    }
    return { ok: balance <= 0.5, months, totalInterest: Math.round(totalInterest) };
  };

  const base = run(0);
  const withExtra = run(extra);

  if (!base.ok || !withExtra.ok) {
    return {
      ok: false,
      baseEmi: Math.round(baseEmi),
      baseMonths: n,
      newMonths: Infinity,
      monthsSaved: 0,
      baseInterest: Infinity,
      newInterest: Infinity,
      interestSaved: 0,
      exceedsSurplus: Number.isFinite(monthlyLeft) && extra > monthlyLeft,
    };
  }

  return {
    ok: true,
    baseEmi: Math.round(baseEmi),
    baseMonths: base.months,
    newMonths: withExtra.months,
    monthsSaved: Math.max(0, base.months - withExtra.months),
    baseInterest: base.totalInterest,
    newInterest: withExtra.totalInterest,
    interestSaved: Math.max(0, base.totalInterest - withExtra.totalInterest),
    exceedsSurplus: Number.isFinite(monthlyLeft) && extra > Math.max(0, monthlyLeft),
  };
}

/**
 * Live monthly totals from the shared profile state shape.
 */
export function computeProfileTotals(profile) {
  const monthlyIncome = Math.max(0, safeNum(profile?.takeHomeIncome, 0));
  const bills = Math.max(0, safeNum(profile?.householdBills, 0));
  const lifestyle = Math.max(0, safeNum(profile?.diningSubscriptions, 0));
  const cardSpend = Math.max(0, safeNum(cardTotals(profile).monthlySpend, 0));
  const cardRevolving = Math.max(0, safeNum(cardTotals(profile).revolvingBalance, 0));
  const cardMonthlyRate = Math.max(0, safeNum(cardTotals(profile).monthlyRatePercent, 3.5));

  const loans = Array.isArray(profile?.loans) ? profile.loans : [];
  const loanSummaries = loans.map((loan) => {
    const remainingMonths = Math.max(0, Math.round(safeNum(loan.remainingTenureYears, 0) * 12));
    const emi = Math.round(computeEMI(loan.principal, loan.annualRatePercent, remainingMonths));
    const r = Math.max(0, safeNum(loan.annualRatePercent, 0)) / 12 / 100;
    const minInterestEmi = Math.ceil(Math.max(0, safeNum(loan.principal, 0)) * r);
    const providedEmi = safeNum(loan.currentEmi, 0);
    const nonAmortizing =
      providedEmi > 0 && r > 0 && providedEmi <= Math.max(0, safeNum(loan.principal, 0)) * r;

    return {
      ...loan,
      remainingMonths,
      computedEmi: emi,
      minInterestEmi,
      nonAmortizing,
    };
  });

  const totalEmi = loanSummaries.reduce((sum, l) => sum + l.computedEmi, 0);
  const lifestyleTotal = lifestyle + cardSpend;
  const totalOutflow = bills + lifestyle + cardSpend + totalEmi;
  const monthlyLeft = monthlyIncome - totalOutflow;
  const leftPercent = monthlyIncome > 0 ? (monthlyLeft / monthlyIncome) * 100 : 0;

  let surplusStatus = 'healthy';
  if (monthlyIncome > 0 && monthlyLeft < 0) surplusStatus = 'negative';
  else if (monthlyIncome > 0 && leftPercent < 10) surplusStatus = 'warning';
  else if (monthlyIncome === 0 && totalOutflow > 0) surplusStatus = 'negative';

  const annualCardCost = cardRevolving * ((cardMonthlyRate * 12) / 100) * 1.18;

  return {
    monthlyIncome,
    bills,
    lifestyle,
    cardSpend,
    lifestyleTotal,
    cardRevolving,
    annualCardCost: Math.round(annualCardCost),
    totalEmi,
    totalOutflow,
    monthlyLeft,
    leftPercent,
    surplusStatus,
    loanSummaries,
    hasDebt: loans.length > 0 || cardRevolving > 0,
  };
}
