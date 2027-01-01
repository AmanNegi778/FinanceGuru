import { cardTotals } from './cards.js';
import {
  LENDER_DIRECTORY,
  ESCALATION_PORTALS,
  REGULATORY_UPDATES,
} from '../data/mockData.js';

// ---------------------------------------------------------------------------
// Safe Numeric & Indian Formatting Helpers
// ---------------------------------------------------------------------------

export function safeNum(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

export function clamp(value, min, max) {
  return Math.min(Math.max(safeNum(value, min), min), max);
}

export function formatINR(value, maximumFractionDigits = 0) {
  const n = safeNum(value, 0);
  const abs = Math.abs(n);
  const formatted = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits,
    minimumFractionDigits: maximumFractionDigits > 0 ? maximumFractionDigits : 0,
  }).format(abs);
  return n < 0 ? `-${formatted}` : formatted;
}

export function formatCompactINR(value) {
  const n = safeNum(value, 0);
  const abs = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2)} L`;
  if (abs >= 1000) return `${sign}₹${(abs / 1000).toFixed(1)}K`;
  return `${sign}₹${Math.round(abs)}`;
}

export function formatMonthsToYears(totalMonths) {
  const m = Math.max(0, Math.round(safeNum(totalMonths, 0)));
  const yrs = Math.floor(m / 12);
  const rem = m % 12;
  if (yrs === 0) return `${rem} mo`;
  if (rem === 0) return `${yrs} yr${yrs === 1 ? '' : 's'}`;
  return `${yrs} yr${yrs === 1 ? '' : 's'} ${rem} mo`;
}

// ---------------------------------------------------------------------------
// Core Loan, EMI & Amortization Engine
// ---------------------------------------------------------------------------

/**
 * Exact standard reducing-balance EMI calculation.
 * Handles zero interest rate, zero principal, and zero tenure safely.
 */
export function calculateEMI(principal, annualRatePercent, tenureYears) {
  const P = Math.max(0, safeNum(principal, 0));
  const n = Math.max(0, Math.round(safeNum(tenureYears, 0) * 12));
  const annualRate = Math.max(0, safeNum(annualRatePercent, 0));

  if (P <= 0 || n <= 0) return 0;
  if (annualRate === 0) return P / n;

  const r = annualRate / 100 / 12;
  const factor = Math.pow(1 + r, n);
  if (!Number.isFinite(factor) || factor <= 1) return P / n;
  return (P * r * factor) / (factor - 1);
}

/**
 * Month-by-month deterministic loan amortization simulator.
 * Supports:
 *  - mode: 'reduce-tenure' (keep EMI constant -> finishes earlier, saves max interest)
 *  - mode: 'reduce-emi' (recalculate lower EMI for remaining original tenure)
 *  - extraMonthly: extra principal paid every month
 *  - annualLumpSum: extra principal paid every 12th month
 */
export function simulateAmortization(
  principal,
  annualRatePercent,
  tenureYears,
  options = {}
) {
  const P = Math.max(0, safeNum(principal, 0));
  const n = Math.max(0, Math.round(safeNum(tenureYears, 0) * 12));
  const annualRate = Math.max(0, safeNum(annualRatePercent, 0));
  const extraMonthly = Math.max(0, safeNum(options.extraMonthly, 0));
  const annualLumpSum = Math.max(0, safeNum(options.annualLumpSum, 0));
  const mode = options.mode === 'reduce-emi' ? 'reduce-emi' : 'reduce-tenure';

  if (P <= 0 || n <= 0) {
    return {
      baseEmi: 0,
      endingEmi: 0,
      months: 0,
      years: 0,
      totalInterest: 0,
      totalPrincipalPaid: 0,
      totalPaid: 0,
      firstYearInterest: 0,
      yearlySchedule: [{ year: 0, balance: 0, cumulativeInterest: 0 }],
    };
  }

  const r = annualRate / 100 / 12;
  const baseEmi = calculateEMI(P, annualRate, tenureYears);
  let currentEmi = baseEmi;
  let balance = P;
  let totalInterest = 0;
  let totalPrincipalPaid = 0;
  let firstYearInterest = 0;
  let month = 0;

  // Hard cap to avoid infinite loops if inputs are pathological
  const maxMonths = Math.max(n + 600, 1200);
  const yearlySchedule = [{ year: 0, balance: Math.round(P), cumulativeInterest: 0 }];

  while (balance > 0.5 && month < maxMonths) {
    month += 1;
    const interest = balance * r;
    if (month <= 12) firstYearInterest += interest;

    let scheduledPrincipal = currentEmi - interest;
    if (scheduledPrincipal < 0) {
      // Negative amortization guard (rate hike scenario where EMI < interest)
      scheduledPrincipal = 0;
    }

    const lump = annualLumpSum > 0 && month % 12 === 0 ? annualLumpSum : 0;
    let totalPrincipalThisMonth = scheduledPrincipal + extraMonthly + lump;

    if (totalPrincipalThisMonth >= balance) {
      totalPrincipalThisMonth = balance;
      balance = 0;
    } else {
      balance -= totalPrincipalThisMonth;
    }

    totalInterest += interest;
    totalPrincipalPaid += totalPrincipalThisMonth;

    // In 'reduce-emi' mode, whenever extra principal or lump sum was applied,
    // re-amortize the reduced balance over the original remaining tenure so EMI drops.
    if (mode === 'reduce-emi' && balance > 0.5 && (extraMonthly > 0 || lump > 0)) {
      const remainingOriginalMonths = n - month;
      if (remainingOriginalMonths > 0) {
        currentEmi =
          r === 0
            ? balance / remainingOriginalMonths
            : (balance * r * Math.pow(1 + r, remainingOriginalMonths)) /
              (Math.pow(1 + r, remainingOriginalMonths) - 1);
      }
    }

    if (month % 12 === 0 || balance === 0) {
      yearlySchedule.push({
        year: Number((month / 12).toFixed(2)),
        balance: Math.round(balance),
        cumulativeInterest: Math.round(totalInterest),
      });
    }
  }

  return {
    baseEmi: Math.round(baseEmi),
    rawBaseEmi: baseEmi,
    endingEmi: Math.round(currentEmi),
    months: month,
    years: month / 12,
    totalInterest: Math.round(totalInterest),
    totalPrincipalPaid: Math.round(totalPrincipalPaid),
    totalPaid: Math.round(totalPrincipalPaid + totalInterest),
    firstYearInterest: Math.round(firstYearInterest),
    yearlySchedule,
  };
}

/**
 * Silent Tenure Creep calculator: holds EMI fixed after an upward rate hike.
 */
export function simulateTenureCreep(
  principal,
  annualRatePercent,
  tenureYears,
  rateHikePercent = 1.0
) {
  const P = Math.max(0, safeNum(principal, 0));
  const n = Math.max(0, Math.round(safeNum(tenureYears, 0) * 12));
  const oldRate = Math.max(0, safeNum(annualRatePercent, 0));
  const newRate = Math.max(0, oldRate + safeNum(rateHikePercent, 0));

  if (P <= 0 || n <= 0) {
    return {
      originalMonths: 0,
      newMonths: 0,
      extraMonths: 0,
      originalInterest: 0,
      newInterest: 0,
      extraInterest: 0,
      negativeAmortization: false,
    };
  }

  const fixedEmi = calculateEMI(P, oldRate, tenureYears);
  const baseSim = simulateAmortization(P, oldRate, tenureYears);
  const newR = newRate / 100 / 12;
  const firstMonthInterest = P * newR;

  if (newR > 0 && fixedEmi <= firstMonthInterest) {
    return {
      originalMonths: n,
      newMonths: Infinity,
      extraMonths: Infinity,
      originalInterest: baseSim.totalInterest,
      newInterest: Infinity,
      extraInterest: Infinity,
      fixedEmi: Math.round(fixedEmi),
      firstMonthInterest: Math.round(firstMonthInterest),
      negativeAmortization: true,
    };
  }

  let balance = P;
  let totalInterest = 0;
  let month = 0;
  const cap = 1200;
  while (balance > 0.5 && month < cap) {
    month += 1;
    const interest = balance * newR;
    let princ = fixedEmi - interest;
    if (princ >= balance) {
      princ = balance;
      balance = 0;
    } else {
      balance -= princ;
    }
    totalInterest += interest;
  }

  return {
    originalMonths: n,
    newMonths: month,
    extraMonths: Math.max(0, month - n),
    originalInterest: baseSim.totalInterest,
    newInterest: Math.round(totalInterest),
    extraInterest: Math.max(0, Math.round(totalInterest - baseSim.totalInterest)),
    fixedEmi: Math.round(fixedEmi),
    firstMonthInterest: Math.round(firstMonthInterest),
    negativeAmortization: month >= cap && balance > 1,
  };
}

// ---------------------------------------------------------------------------
// Step 2: Cashflow & Debt Dashboard Snapshot
// ---------------------------------------------------------------------------

export function computeCashflowSnapshot(profile) {
  const takeHomeIncome = Math.max(0, safeNum(profile?.takeHomeIncome, 0));
  const householdBills = Math.max(0, safeNum(profile?.householdBills, 0));
  const diningSubscriptions = Math.max(0, safeNum(profile?.diningSubscriptions, 0));
  const cardMonthlySpend = Math.max(0, safeNum(cardTotals(profile).monthlySpend, 0));
  const cardRevolving = Math.max(0, safeNum(cardTotals(profile).revolvingBalance, 0));
  const cardMonthlyRate = Math.max(0, safeNum(cardTotals(profile).monthlyRatePercent, 3.5));

  const loans = Array.isArray(profile?.loans) ? profile.loans : [];
  const enrichedLoans = loans.map((loan) => {
    const sim = simulateAmortization(
      loan.principal,
      loan.annualRatePercent,
      loan.remainingTenureYears
    );
    return {
      ...loan,
      monthlyEmi: sim.baseEmi,
      remainingInterest: sim.totalInterest,
      totalPayable: sim.totalPaid,
      firstYearInterest: sim.firstYearInterest,
      totalMonths: sim.months,
    };
  });

  const totalLoanEmi = enrichedLoans.reduce((sum, l) => sum + l.monthlyEmi, 0);
  const totalLoanPrincipal = enrichedLoans.reduce(
    (sum, l) => sum + Math.max(0, safeNum(l.principal, 0)),
    0
  );
  const totalLoanRemainingInterest = enrichedLoans.reduce(
    (sum, l) => sum + l.remainingInterest,
    0
  );

  const totalOutflow =
    householdBills + totalLoanEmi + cardMonthlySpend + diningSubscriptions;
  const monthlySurplus = takeHomeIncome - totalOutflow;
  const surplusPercent =
    takeHomeIncome > 0 ? (monthlySurplus / takeHomeIncome) * 100 : 0;

  const savingsCash = Math.max(0, safeNum(profile?.assets?.savingsCash, 0));
  const fdAmount = Math.max(0, safeNum(profile?.assets?.fdAmount, 0));
  const bondAmount = Math.max(0, safeNum(profile?.assets?.bondAmount, 0));
  const totalLiquidCash = savingsCash + fdAmount + bondAmount;
  const totalDebt = totalLoanPrincipal + cardRevolving;
  const netWorth = totalLiquidCash - totalDebt;

  const annualInsurancePremium = (profile?.insurancePolicies || [])
    .filter((p) => p.active)
    .reduce((sum, p) => sum + Math.max(0, safeNum(p.annualPremium, 0)), 0);

  // Clean breakdown array for Recharts
  const homeEmi = enrichedLoans
    .filter((l) => l.type === 'Home')
    .reduce((sum, l) => sum + l.monthlyEmi, 0);
  const eduEmi = enrichedLoans
    .filter((l) => l.type === 'Education')
    .reduce((sum, l) => sum + l.monthlyEmi, 0);
  const otherEmi = enrichedLoans
    .filter((l) => l.type !== 'Home' && l.type !== 'Education')
    .reduce((sum, l) => sum + l.monthlyEmi, 0);

  const breakdown = [
    { name: 'Household & Bills', value: Math.round(householdBills), color: '#94a3b8' },
    ...(homeEmi > 0 ? [{ name: 'Home Loan EMI', value: Math.round(homeEmi), color: '#e4e4e7' }] : []),
    ...(eduEmi > 0 ? [{ name: 'Education Loan EMI', value: Math.round(eduEmi), color: '#60a5fa' }] : []),
    ...(otherEmi > 0 ? [{ name: 'Other Loan EMIs', value: Math.round(otherEmi), color: '#a78bfa' }] : []),
    { name: 'Credit Card Spend', value: Math.round(cardMonthlySpend), color: '#fb7185' },
    { name: 'Dining & Subs', value: Math.round(diningSubscriptions), color: '#fbbf24' },
    ...(monthlySurplus > 0
      ? [{ name: 'Monthly Surplus', value: Math.round(monthlySurplus), color: '#10b981' }]
      : []),
  ].filter((item) => item.value > 0);

  // Unified liabilities list including revolving card
  const allLiabilities = [
    ...enrichedLoans.map((l) => ({
      id: l.id,
      name: `${l.type} Loan`,
      lender: l.lender || 'Unspecified Lender',
      rateLabel: `${safeNum(l.annualRatePercent).toFixed(2)}% p.a. (${l.rateType})`,
      annualRatePercent: safeNum(l.annualRatePercent),
      monthlyEmi: l.monthlyEmi,
      balance: Math.max(0, safeNum(l.principal, 0)),
      remainingInterest: l.remainingInterest,
      isCard: false,
    })),
  ];

  if (cardRevolving > 0 || cardMonthlySpend > 0) {
    const apr = cardMonthlyRate * 12;
    const annualWithGst = apr * 1.18;
    allLiabilities.push({
      id: 'credit-card-revolving',
      name: 'Credit Card',
      lender: cardTotals(profile).issuer || 'Revolving Card Balance',
      rateLabel: `${apr.toFixed(1)}% APR (+18% GST = ${annualWithGst.toFixed(2)}%)`,
      annualRatePercent: annualWithGst,
      monthlyEmi: Math.round(cardRevolving * 0.05), // illustrative 5% min due
      balance: cardRevolving,
      remainingInterest: Math.round(cardRevolving * (annualWithGst / 100)),
      isCard: true,
    });
  }

  return {
    takeHomeIncome,
    householdBills,
    diningSubscriptions,
    cardMonthlySpend,
    cardRevolving,
    totalLoanEmi,
    totalLoanPrincipal,
    totalLoanRemainingInterest,
    totalOutflow,
    monthlySurplus,
    surplusPercent,
    savingsCash,
    fdAmount,
    bondAmount,
    totalLiquidCash,
    totalDebt,
    netWorth,
    annualInsurancePremium,
    enrichedLoans,
    allLiabilities,
    breakdown,
    essentialMonthlyOutflow: householdBills + totalLoanEmi,
  };
}

// ---------------------------------------------------------------------------
// Step 3: Next-Rupee Rescue Engine (Traffic Cop, OD Tip, Tax-Myth Buster)
// ---------------------------------------------------------------------------

export function computeNextRupeeRescue(profile, snapshot) {
  const taxSlab = clamp(profile?.taxSlab, 0, 0.35);
  const cessMultiplier = 1.04;
  const effectiveTaxRate = taxSlab * cessMultiplier; // e.g., 0.30 * 1.04 = 0.312
  const taxRegime = profile?.taxRegime === 'old' ? 'old' : 'new';

  const postTaxYield = (preTaxRatePercent) =>
    Math.max(0, safeNum(preTaxRatePercent, 0)) * (1 - effectiveTaxRate);

  const savingsCash = Math.max(0, safeNum(profile?.assets?.savingsCash, 0));
  const savingsRate = Math.max(0, safeNum(profile?.assets?.savingsRatePercent, 2.5));
  const fdAmount = Math.max(0, safeNum(profile?.assets?.fdAmount, 0));
  const fdRate = Math.max(0, safeNum(profile?.assets?.fdRatePercent, 6.4));
  const bondAmount = Math.max(0, safeNum(profile?.assets?.bondAmount, 0));
  const bondRate = Math.max(0, safeNum(profile?.assets?.bondRatePercent, 7.25));

  const cardRevolving = Math.max(0, safeNum(cardTotals(profile).revolvingBalance, 0));
  const cardMonthlyRate = Math.max(0, safeNum(cardTotals(profile).monthlyRatePercent, 3.5));
  const cardAprPercent = cardMonthlyRate * 12;
  const cardEffectiveCostPercent = cardAprPercent * 1.18; // + 18% GST on interest

  // 1) Revolving Credit Card vs. Low-Yield FD / Savings / Bond Trap
  // Pick FD first if present; otherwise fall back to Savings or Bond so comparison stays live.
  let comparedAssetName = 'Bank FD';
  let comparedAssetAmount = fdAmount;
  let comparedAssetPreTaxRate = fdRate;
  if (fdAmount <= 0 && savingsCash > 0) {
    comparedAssetName = 'Savings Account';
    comparedAssetAmount = savingsCash;
    comparedAssetPreTaxRate = savingsRate;
  } else if (fdAmount <= 0 && bondAmount > 0) {
    comparedAssetName = 'Govt Bond';
    comparedAssetAmount = bondAmount;
    comparedAssetPreTaxRate = bondRate;
  }

  const overlapAmount = Math.min(cardRevolving, comparedAssetAmount);
  const assetPostTaxRatePercent = postTaxYield(comparedAssetPreTaxRate);
  const annualCardInterestPlusGst =
    overlapAmount * (cardEffectiveCostPercent / 100);
  const annualCardInterestBaseOnly = overlapAmount * (cardAprPercent / 100);
  const annualCardGstOnly = annualCardInterestPlusGst - annualCardInterestBaseOnly;
  const annualAssetPostTaxReturn =
    overlapAmount * (assetPostTaxRatePercent / 100);
  const annualBurnOnOverlap = Math.max(
    0,
    annualCardInterestPlusGst - annualAssetPostTaxReturn
  );
  const annualCardCostTotal =
    cardRevolving * (cardEffectiveCostPercent / 100);

  const cardTrap = {
    active: cardRevolving > 0,
    hasOverlap: overlapAmount > 0,
    cardRevolving,
    comparedAssetName,
    comparedAssetAmount,
    comparedAssetPreTaxRate,
    assetPostTaxRatePercent,
    overlapAmount,
    cardMonthlyRate,
    cardAprPercent,
    cardEffectiveCostPercent,
    annualCardInterestBaseOnly,
    annualCardGstOnly,
    annualCardInterestPlusGst,
    annualAssetPostTaxReturn,
    annualBurnOnOverlap,
    annualCardCostTotal,
    spreadPercent: Math.max(0, cardEffectiveCostPercent - assetPostTaxRatePercent),
  };

  // Full Asset-vs-Debt post-tax spread table
  const assetComparisons = [
    {
      id: 'savings',
      name: 'Savings Account',
      amount: savingsCash,
      preTaxRate: savingsRate,
      postTaxRate: postTaxYield(savingsRate),
    },
    {
      id: 'fd',
      name: 'Bank Fixed Deposit',
      amount: fdAmount,
      preTaxRate: fdRate,
      postTaxRate: postTaxYield(fdRate),
    },
    {
      id: 'bond',
      name: 'Govt / Corporate Bond',
      amount: bondAmount,
      preTaxRate: bondRate,
      postTaxRate: postTaxYield(bondRate),
    },
  ].filter((a) => a.amount > 0);

  const highestDebtLoan = [...snapshot.enrichedLoans].sort(
    (a, b) => safeNum(b.annualRatePercent) - safeNum(a.annualRatePercent)
  )[0];

  const benchmarkDebtRate =
    cardRevolving > 0
      ? cardEffectiveCostPercent
      : highestDebtLoan
      ? safeNum(highestDebtLoan.annualRatePercent)
      : 0;
  const benchmarkDebtName =
    cardRevolving > 0
      ? 'Credit Card (incl. GST)'
      : highestDebtLoan
      ? `${highestDebtLoan.type} Loan`
      : 'No Active Debt';

  const trafficMatrix = assetComparisons.map((asset) => {
    const spread = benchmarkDebtRate - asset.postTaxRate;
    let status = 'ok';
    if (cardRevolving > 0 && asset.postTaxRate < cardEffectiveCostPercent) {
      status = 'red';
    } else if (spread > 1.5) {
      status = 'amber';
    }
    return {
      ...asset,
      vsDebtName: benchmarkDebtName,
      vsDebtRate: benchmarkDebtRate,
      spread,
      annualGapOnBalance: Math.max(0, asset.amount * (spread / 100)),
      status,
    };
  });

  // 2) "Bank Twin" Home Loan Overdraft Tip
  const homeLoan = snapshot.enrichedLoans.find((l) => l.type === 'Home');
  const homeLoanOdTip = homeLoan && savingsCash > 0
    ? (() => {
        const parkedCash = Math.min(savingsCash, homeLoan.principal);
        const savingsPostTax = postTaxYield(savingsRate);
        const loanRate = safeNum(homeLoan.annualRatePercent);
        const annualInterestAvoided = parkedCash * (loanRate / 100);
        const annualSavingsPostTaxEarned = parkedCash * (savingsPostTax / 100);
        const netAnnualAdvantage = Math.max(
          0,
          annualInterestAvoided - annualSavingsPostTaxEarned
        );
        return {
          applicable: savingsCash >= 25000,
          homeLoan,
          parkedCash,
          savingsRate,
          savingsPostTax,
          loanRate,
          annualInterestAvoided,
          annualSavingsPostTaxEarned,
          netAnnualAdvantage,
          netSpreadPercent: Math.max(0, loanRate - savingsPostTax),
        };
      })()
    : null;

  // 3) Tax Myth Buster (Income tax Act, 2025, effective April 1, 2026)
  const selfOccupiedHome = snapshot.enrichedLoans.find(
    (l) => l.type === 'Home' && l.occupancy !== 'rented'
  );
  const rentedHome = snapshot.enrichedLoans.find(
    (l) => l.type === 'Home' && l.occupancy === 'rented'
  );
  const eduLoan = snapshot.enrichedLoans.find((l) => l.type === 'Education');

  const homeMythRate = selfOccupiedHome
    ? safeNum(selfOccupiedHome.annualRatePercent) * (1 - effectiveTaxRate)
    : 0;
  const eduMythRate = eduLoan
    ? safeNum(eduLoan.annualRatePercent) * (1 - effectiveTaxRate)
    : 0;

  const yearOneHomeInterest = selfOccupiedHome ? selfOccupiedHome.firstYearInterest : 0;
  const yearOneEduInterest = eduLoan ? eduLoan.firstYearInterest : 0;

  // Old regime max cap for self-occupied home loan interest is Rs 2,00,000; Section 129 (80E) has no cap on actual interest.
  const hypotheticalOldHomeTaxSaved = Math.min(yearOneHomeInterest, 200000) * effectiveTaxRate;
  const hypotheticalOldEduTaxSaved = yearOneEduInterest * effectiveTaxRate;

  const taxMyth = {
    taxRegime,
    effectiveTaxRate,
    taxSlabPercent: taxSlab * 100,
    hasSelfOccupiedHome: Boolean(selfOccupiedHome),
    hasRentedHome: Boolean(rentedHome),
    hasEduLoan: Boolean(eduLoan),
    selfOccupiedHomeRate: selfOccupiedHome ? safeNum(selfOccupiedHome.annualRatePercent) : 0,
    eduLoanRate: eduLoan ? safeNum(eduLoan.annualRatePercent) : 0,
    homeMythRate,
    eduMythRate,
    yearOneHomeInterest,
    yearOneEduInterest,
    hypotheticalOldHomeTaxSaved,
    hypotheticalOldEduTaxSaved,
    triggered:
      taxRegime === 'new' && (Boolean(selfOccupiedHome) || Boolean(eduLoan)),
  };

  // 4) Numbered Surplus Allocation Plan (#1 to #4)
  const essentialMonthly = Math.max(snapshot.essentialMonthlyOutflow, 1);
  const emergencyTarget3Mo = essentialMonthly * 3;
  const emergencyTarget6Mo = essentialMonthly * 6;
  const currentEmergencyPool = savingsCash + fdAmount;
  const monthsCovered = currentEmergencyPool / essentialMonthly;
  const emergencyShortfall = Math.max(0, emergencyTarget3Mo - currentEmergencyPool);
  const surplusAfterBills = Math.max(0, snapshot.monthlySurplus);
  const highestFloatingLoan = [...snapshot.enrichedLoans]
    .filter((l) => l.rateType === 'Floating' || l.rateType === 'Hybrid')
    .sort((a, b) => safeNum(b.annualRatePercent) - safeNum(a.annualRatePercent))[0];

  const surplusPlan = [
    {
      rank: 1,
      status: cardTrap.active ? 'urgent' : 'done',
      titleEn: cardTrap.active
        ? `Kill ${formatINR(cardRevolving)} Credit Card Balance First`
        : 'Zero Revolving Card Debt (Clear!)',
      titleHi: cardTrap.active
        ? `Pehle ${formatINR(cardRevolving)} Credit Card karza khatam karein`
        : 'Koi Credit Card karza nahi hai (Shabaash!)',
      detailEn: cardTrap.active
        ? `Break ${formatINR(cardTrap.overlapAmount)} from your ${cardTrap.comparedAssetName} (or use monthly surplus) to avoid ${cardEffectiveCostPercent.toFixed(2)}% p.a. effective interest incl. GST.`
        : 'Keep paying the full card statement balance on auto-debit before due date so you never trigger 42% APR + 18% GST.',
      detailHi: cardTrap.active
        ? `${cardTrap.comparedAssetName} se ${formatINR(cardTrap.overlapAmount)} nikal kar card zero karein, warna har saal ${formatINR(cardTrap.annualBurnOnOverlap)} faltu jal jayenge.`
        : 'Hamesha poora card bill auto-debit par rakhein taaki 42% APR + GST kabhi na lage.',
      impactLabel: cardTrap.active
        ? `Saves ~${formatINR(cardTrap.annualBurnOnOverlap)}/yr`
        : 'Protected',
    },
    {
      rank: 2,
      status: emergencyShortfall > 0 ? 'attention' : 'done',
      titleEn:
        emergencyShortfall > 0
          ? `Top Up Emergency Buffer (+${formatINR(emergencyShortfall)})`
          : `Emergency Buffer Healthy (${monthsCovered.toFixed(1)} months covered)`,
      titleHi:
        emergencyShortfall > 0
          ? `Emergency Fund poora karein (+${formatINR(emergencyShortfall)})`
          : `Emergency Fund surakshit hai (${monthsCovered.toFixed(1)} mahine ka cover)`,
      detailEn:
        emergencyShortfall > 0
          ? `Target 3 to 6 months of core bills + EMIs (${formatINR(emergencyTarget3Mo)} to ${formatINR(emergencyTarget6Mo)}). Current liquid pool (after keeping card payoff in mind) should stay withdrawable.`
          : `3 months target is ${formatINR(emergencyTarget3Mo)} (6 months: ${formatINR(emergencyTarget6Mo)}). After card payoff (${formatINR(Math.max(0, currentEmergencyPool - cardRevolving))} left), keep excess savings idle-proof.`,
      detailHi:
        emergencyShortfall > 0
          ? `Kam se kam 3 se 6 mahine ke bills + EMI (${formatINR(emergencyTarget3Mo)} se ${formatINR(emergencyTarget6Mo)}) liquid FD/Savings me rakhein.`
          : `3 mahine ka target ${formatINR(emergencyTarget3Mo)} hai. Aapke paas abhi ${formatINR(currentEmergencyPool)} liquid cash + FD hai.`,
      impactLabel: `${monthsCovered.toFixed(1)} mo cover`,
    },
    {
      rank: 3,
      status: highestFloatingLoan ? 'active' : 'done',
      titleEn: highestFloatingLoan
        ? `Direct Extra Principal to ${highestFloatingLoan.type} Loan (${safeNum(highestFloatingLoan.annualRatePercent).toFixed(2)}%)`
        : 'No Floating Loan to Prepay',
      titleHi: highestFloatingLoan
        ? `Extra paisa ${highestFloatingLoan.type} Loan (${safeNum(highestFloatingLoan.annualRatePercent).toFixed(2)}%) me daalein`
        : 'Prepayment ke liye koi floating loan nahi',
      detailEn: highestFloatingLoan
        ? surplusAfterBills > 0
          ? `Route ${formatINR(surplusAfterBills)}/mo surplus as extra principal to your highest-rate floating loan and instruct the lender in writing: "REDUCE TENURE, not EMI."`
          : `Fix your monthly cashflow deficit first; once surplus returns, target your ${highestFloatingLoan.type} loan at ${safeNum(highestFloatingLoan.annualRatePercent).toFixed(2)}%.`
        : 'No active floating loans detected in your profile.',
      detailHi: highestFloatingLoan
        ? `Apne ${formatINR(surplusAfterBills)}/mahine surplus ko sabse mehenge floating loan me daalein aur bank ko likhkar bolein: "Tenure kam karo, EMI nahi."`
        : 'Aapki profile me abhi koi floating loan nahi hai.',
      impactLabel: highestFloatingLoan
        ? `${safeNum(highestFloatingLoan.annualRatePercent).toFixed(2)}% guaranteed`
        : 'None',
    },
    {
      rank: 4,
      status: homeLoanOdTip?.applicable ? 'info' : 'done',
      titleEn: homeLoanOdTip?.applicable
        ? `Consider Home Loan Overdraft ("Bank Twin") for ${formatINR(homeLoanOdTip.parkedCash)}`
        : 'Audit Fine Print & Link Cash Smartly',
      titleHi: homeLoanOdTip?.applicable
        ? `${formatINR(homeLoanOdTip.parkedCash)} idle cash ko Home Loan Overdraft me park karein`
        : 'Loan Agreement aur Policy fine-print check karein',
      detailEn: homeLoanOdTip?.applicable
        ? `Instead of earning ${homeLoanOdTip.savingsPostTax.toFixed(2)}% post-tax in savings, parking cash in an interest-saver OD account cuts daily interest at ${homeLoanOdTip.loanRate.toFixed(2)}% while staying withdrawable.`
        : 'Run Step 5 (KFS vs Agreement Auditor) and verify your active health policy waiting period stays within 36 months.',
      detailHi: homeLoanOdTip?.applicable
        ? `Savings me ${homeLoanOdTip.savingsPostTax.toFixed(2)}% post tax kamane ki jagah, OD linked home loan me paisa ${homeLoanOdTip.loanRate.toFixed(2)}% bachaata hai, aur zarurat par nikaal bhi sakte hain.`
        : 'Step 5 me KFS vs Agreement aur Health Policy ki waiting period check karein.',
      impactLabel: homeLoanOdTip?.applicable
        ? `~${formatINR(homeLoanOdTip.netAnnualAdvantage)}/yr saved`
        : 'Step 5 check',
    },
  ];

  return {
    effectiveTaxRate,
    taxSlabPercent: taxSlab * 100,
    cessMultiplier,
    taxRegime,
    postTaxYield,
    cardTrap,
    trafficMatrix,
    homeLoanOdTip,
    taxMyth,
    surplusPlan,
    emergencyTarget3Mo,
    emergencyTarget6Mo,
    monthsCovered,
  };
}

// ---------------------------------------------------------------------------
// Step 4: Lender Watchdog Matcher & Smart Escalation Router
// ---------------------------------------------------------------------------

export function profileLender(rawName) {
  const name = (rawName || '').trim();
  const normalized = name.toLowerCase();

  // Check explicit directory matches (HFCs checked first when specific terms exist)
  let bestMatch = null;
  if (normalized) {
    // Sort by longest alias first so "icici home finance" beats "icici"
    const candidates = LENDER_DIRECTORY.flatMap((entry) =>
      entry.aliases.map((alias) => ({ entry, alias }))
    ).sort((a, b) => b.alias.length - a.alias.length);

    const hit = candidates.find(({ alias }) => normalized.includes(alias));
    if (hit) bestMatch = hit.entry;
  }

  if (bestMatch) {
    const portal = ESCALATION_PORTALS[bestMatch.isHFC ? 'NHB' : 'RBI'];
    return {
      queryName: name || bestMatch.name,
      matchedName: bestMatch.name,
      matchedFromDirectory: true,
      entityType: bestMatch.entityType,
      isHFC: bestMatch.isHFC,
      regulator: bestMatch.regulator,
      demoSnapshot: bestMatch.demoSnapshot,
      portal,
    };
  }

  // Fallback deterministic entity-type inference
  const isHFC =
    normalized.includes('housing finance') ||
    normalized.includes(' hfc') ||
    normalized.endsWith('hfc') ||
    normalized.includes('griha') ||
    normalized.includes('home finance');

  const isNBFC =
    !isHFC &&
    (normalized.includes('nbfc') ||
      normalized.includes('finserv') ||
      normalized.includes('finance') ||
      normalized.includes('capital') ||
      normalized.includes('financial') ||
      normalized.includes('cred'));

  const entityType = isHFC
    ? 'Housing Finance Company (HFC)'
    : isNBFC
    ? 'NBFC'
    : 'Scheduled Bank (Inferred)';

  const portal = ESCALATION_PORTALS[isHFC ? 'NHB' : 'RBI'];

  return {
    queryName: name || 'Unspecified Lender',
    matchedName: name || 'Unspecified Lender',
    matchedFromDirectory: false,
    entityType,
    isHFC,
    regulator: isHFC ? 'NHB' : 'RBI',
    demoSnapshot: {
      penaltyCategory: isHFC
        ? 'Unseeded Lender. Typical HFC checks: conversion fee & prepayment ledger TAT'
        : 'Unseeded Lender. Typical checks: KFS fee match & floating rate reset notices',
      complaintTrend: 'No local snapshot seeded. Verify official RBI/NHB annual report',
      grievanceSla: isHFC
        ? '30 days internal HFC wait before NHB GRIDS'
        : '30 days internal lender wait before RB-IOS, 2026',
      avgResolutionDays: null,
      nodalEmail: 'Check lender official website → Principal Nodal Officer',
      exampleOrderRef: isHFC
        ? 'Routed to NHB GRIDS (HFCs are excluded from RB-IOS)'
        : 'Routed to RBI Integrated Ombudsman Scheme (RB-IOS, 2026)',
      snapshotPeriod: 'Rule-based Classification',
    },
    portal,
  };
}

// ---------------------------------------------------------------------------
// Step 5: Fine-Print Trap Auditor (KFS vs Agreement & Health Policy)
// ---------------------------------------------------------------------------

function extractRupeeAmounts(text) {
  if (!text) return [];
  const regex = /(?:rs\.?|inr|₹)\s*([0-9][0-9,]*(?:\.[0-9]+)?)/gi;
  const results = [];
  let m;
  while ((m = regex.exec(text)) !== null) {
    const val = Number(m[1].replace(/,/g, ''));
    if (Number.isFinite(val)) {
      results.push({ value: val, raw: m[0], index: m.index });
    }
  }
  return results;
}

function findClauseContaining(text, regex) {
  if (!text) return '';
  // Prefer paragraph/clause blocks separated by blank lines so "Clause X:" headings
  // stay joined with their body text containing Rs./days/hours values.
  const blocks = text
    .split(/\n{2,}/)
    .map((b) => b.replace(/\s+/g, ' ').trim())
    .filter(Boolean);
  for (const block of blocks) {
    if (regex.test(block)) return block;
  }
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    if (regex.test(line)) return line;
  }
  return '';
}

function findLineWithValue(text, keywordRegex, valueRegex) {
  if (!text) return '';
  const lines = text
    .split(/\n+/)
    .map((l) => l.trim())
    .filter(Boolean);
  for (const line of lines) {
    if (keywordRegex.test(line) && valueRegex.test(line)) return line;
  }
  // Fall back to joining a heading line with its immediate next line
  for (let i = 0; i < lines.length - 1; i += 1) {
    const pair = `${lines[i]} ${lines[i + 1]}`;
    if (keywordRegex.test(pair) && valueRegex.test(pair)) return pair;
  }
  return findClauseContaining(text, keywordRegex);
}

export function auditLoanPair(kfsText = '', agreementText = '', meta = {}) {
  const kfs = String(kfsText || '');
  const agr = String(agreementText || '');
  const rateType = meta.rateType || 'Floating';
  const sanctionYear = safeNum(meta.sanctionYear, 2026);
  const traps = [];
  const checksPassed = [];

  // 1) Undisclosed Processing / Administrative / Documentation Fee (RBI/2024-25/18)
  const rupeeValueRe = /(?:rs\.?|inr|₹)\s*[0-9]/i;
  const feeLineKfs = findLineWithValue(
    kfs,
    /(processing|administrative|admin|documentation|login|upfront)\s*(?:\/\s*[a-z]+\s*)?(?:fee|charge)/i,
    rupeeValueRe
  );
  const feeLineAgr = findLineWithValue(
    agr,
    /(non-refundable|processing|administrative|admin|documentation|login|upfront)[^.\n]{0,80}(?:fee|charge)/i,
    rupeeValueRe
  );

  const kfsFeeAmounts = extractRupeeAmounts(feeLineKfs);
  const agrFeeAmounts = extractRupeeAmounts(feeLineAgr);
  const kfsFeeVal = kfsFeeAmounts.length > 0 ? Math.max(...kfsFeeAmounts.map((a) => a.value)) : 0;
  const agrFeeVal = agrFeeAmounts.length > 0 ? Math.max(...agrFeeAmounts.map((a) => a.value)) : 0;

  if (agrFeeVal > kfsFeeVal) {
    const diff = agrFeeVal - kfsFeeVal;
    traps.push({
      id: 'undisclosed-fee',
      severity: 'high',
      ruleRef: 'RBI/2024-25/18 (KFS Mandate)',
      titleEn: `Undisclosed Fee Trap: ${formatINR(diff)} Missing from KFS`,
      titleHi: `Chhupi Fee Pakdi Gayi: KFS me ${formatINR(diff)} ka zikr nahi hai`,
      summaryEn: `Agreement charges ${formatINR(agrFeeVal)} but KFS lists ${formatINR(kfsFeeVal)}. Since Oct 1, 2024, retail term-loan fees absent from the KFS cannot be charged to the borrower.`,
      summaryHi: `Agreement me ${formatINR(agrFeeVal)} ki fee lagayi gayi hai jabki KFS me ${formatINR(kfsFeeVal)} likha tha. Oct 1, 2024 ke RBI niyam se KFS ke bahar koi fee nahi kaat sakte.`,
      kfsQuote: feeLineKfs || 'No matching fee declared in KFS',
      agreementQuote: feeLineAgr,
      amountImpact: diff,
    });
  } else if (agr.trim()) {
    checksPassed.push({
      id: 'fee-match',
      label: 'No undisclosed upfront processing/admin fee mismatch detected.',
    });
  }

  // 2) Bundled / Pre-checked Mandatory Insurance
  const insLineKfs = findLineWithValue(
    kfs,
    /(insurance|loan\s*shield|protection\s*cover)/i,
    /(optional|not required|mandatory|rs\.?|₹)/i
  );
  const insLineAgr = findLineWithValue(
    agr,
    /(insurance|loan\s*shield|protection\s*group|pre-selected|bundled)/i,
    /(mandatory|pre-selected|\[x\]|compulsory|deducted directly|rs\.?|₹)/i
  );
  const kfsSaysOptional = /optional|not required|voluntary|no insurance/i.test(insLineKfs);
  const agrSaysMandatory = /mandatory|pre-selected|\[x\]|compulsory|deducted directly/i.test(
    insLineAgr || agr
  );
  const agrInsAmounts = extractRupeeAmounts(insLineAgr);
  const agrInsVal = agrInsAmounts.length > 0 ? agrInsAmounts[0].value : 0;

  if (insLineAgr && (agrSaysMandatory || agrInsVal > 0) && (kfsSaysOptional || !insLineKfs)) {
    traps.push({
      id: 'bundled-insurance',
      severity: 'high',
      ruleRef: 'RBI Fair Practices / KFS (RBI/2024-25/18)',
      titleEn: `Bundled "Mandatory" Insurance Trap${agrInsVal > 0 ? `: ${formatINR(agrInsVal)}` : ''}`,
      titleHi: `Jabardasti Insurance Joda Gaya${agrInsVal > 0 ? `: ${formatINR(agrInsVal)}` : ''}`,
      summaryEn: `Agreement marks loan-protection insurance as mandatory/pre-selected (${formatINR(agrInsVal)}), contradicting KFS ("optional"). Lenders cannot force bundled insurance or silently deduct its premium from disbursement.`,
      summaryHi: `Agreement me ${formatINR(agrInsVal)} ka loan-protection insurance "mandatory" karke pre-tick kiya gaya hai jabki KFS me optional tha. Bank bina marzi ke insurance nahi thop sakta.`,
      kfsQuote: insLineKfs || 'No mandatory insurance disclosed in KFS',
      agreementQuote: insLineAgr,
      amountImpact: agrInsVal,
    });
  } else if (agr.trim()) {
    checksPassed.push({
      id: 'insurance-clean',
      label: 'No forced bundled loan-protection insurance clause detected.',
    });
  }

  // 3) Illegal Prepayment / Foreclosure Penalty (RBI/2025-26/64)
  const prepayLineKfs = findLineWithValue(
    kfs,
    /(prepayment|foreclosure|lock-in)/i,
    /(nil|0%|zero|none|%)/i
  );
  const prepayLineAgr = findLineWithValue(
    agr,
    /(prepayment\s*penalty|foreclosure\s*(?:charge|penalty)|lock-in|[0-9]+%\s*prepayment|penalty\s*for\s*first)/i,
    /([0-9]+(?:\.[0-9]+)?\s*%|levied|charge|penalty)/i
  );
  const kfsSaysNil = /nil|0%|zero|none/i.test(prepayLineKfs);
  const percentMatch = prepayLineAgr.match(/([0-9]+(?:\.[0-9]+)?)\s*%/);
  const agrPrepayPct = percentMatch ? Number(percentMatch[1]) : 0;
  const isFloatingOrHybrid =
    rateType === 'Floating' ||
    rateType === 'Hybrid' ||
    /floating|eblr|rblr|dual/i.test(agr + ' ' + kfs);

  if (prepayLineAgr && (agrPrepayPct > 0 || /penalty|lock-in|levied/i.test(prepayLineAgr))) {
    const isPost2026Ban = sanctionYear >= 2026 && isFloatingOrHybrid;
    traps.push({
      id: 'prepayment-penalty',
      severity: isPost2026Ban ? 'high' : 'medium',
      ruleRef: 'RBI/2025-26/64 (Eff. Jan 1, 2026)',
      titleEn: isPost2026Ban
        ? `Illegal Prepayment Penalty (${agrPrepayPct ? `${agrPrepayPct}%` : 'Penalty'} on 2026 Floating Loan)`
        : `Prepayment Penalty Clause Found (${agrPrepayPct ? `${agrPrepayPct}%` : 'Check Eligibility'})`,
      titleHi: isPost2026Ban
        ? `Gair kanooni Prepayment Penalty (${agrPrepayPct ? `${agrPrepayPct}%` : 'Charge'}, 2026 Floating Loan)`
        : `Prepayment Penalty Clause Mila (${agrPrepayPct ? `${agrPrepayPct}%` : 'Rule Check Karein'})`,
      summaryEn: isPost2026Ban
        ? `Since Jan 1, 2026, floating-rate individual non-business loans (and hybrid loans once in floating phase) carry ZERO prepayment/foreclosure penalty. This clause conflicts with RBI/2025-26/64.`
        : `Sanction year is ${sanctionYear} (${rateType}). RBI/2025-26/64 bans penalties for loans sanctioned/renewed on or after Jan 1, 2026. Verify whether your lender waived penalties upon renewal or refinance.`,
      summaryHi: isPost2026Ban
        ? `Jan 1, 2026 ke baad individual non-business floating loans par 0% prepayment penalty hai. Ye clause RBI/2025-26/64 ke khilaf hai.`
        : `Aapke loan ka sanction year ${sanctionYear} (${rateType}) hai. Check karein ki kya loan renew hua hai ya existing RBI floating-home rules apply hote hain.`,
      kfsQuote: prepayLineKfs || 'Prepayment penalty not listed in KFS',
      agreementQuote: prepayLineAgr,
      amountImpact:
        meta.principal && agrPrepayPct > 0
          ? Math.round((safeNum(meta.principal) * agrPrepayPct) / 100)
          : 0,
    });
  } else if (agr.trim()) {
    checksPassed.push({
      id: 'prepay-clean',
      label: 'No prepayment or lock-in penalty clause detected.',
    });
  }

  // 4) Silent Tenure Creep clause check
  const creepLineAgr = findClauseContaining(
    agr,
    /(tenure\s*shall\s*automatically\s*extend|emi\s*will\s*remain\s*constant|residual\s*tenure|silently\s*extend)/i
  );
  if (creepLineAgr) {
    traps.push({
      id: 'silent-tenure-creep',
      severity: 'medium',
      ruleRef: 'RBI Floating-Rate Reset Guidelines',
      titleEn: 'Silent Tenure Creep Warning on Rate Reset',
      titleHi: 'Silent Tenure Creep: Chupchap loan ke saal badhne ka khatra',
      summaryEn:
        'Agreement keeps EMI constant and extends tenure automatically when benchmark rates rise. Always opt in writing to revise EMI or prepay if a rate hike stretches your retirement horizon.',
      summaryHi:
        'Rate badhne par bank EMI same rakhkar chupchap loan ke saal badha deta hai. Reset ke waqt written me EMI ya tenure option choose karein.',
      kfsQuote:
        findLineWithValue(kfs, /(reset\s*clause|tenure\s*option|reset)/i, /(emi|tenure|quarterly|option|reviewed)/i) ||
        'Mentions borrower choice on reset',
      agreementQuote: creepLineAgr,
      amountImpact: 0,
    });
  }

  const totalDirectRupeeRisk = traps.reduce(
    (sum, t) => sum + Math.max(0, safeNum(t.amountImpact, 0)),
    0
  );

  return {
    traps,
    checksPassed,
    totalDirectRupeeRisk,
    isMismatch: traps.length > 0,
    kfsSaysNilPrepay: kfsSaysNil,
  };
}

export function auditHealthPolicy(policyText = '') {
  const text = String(policyText || '');
  const flags = [];
  const passed = [];

  if (!text.trim()) {
    return { flags, passed };
  }

  // 1) Pre-Existing Disease (PED) Waiting Period > 36 months
  const pedLine = findLineWithValue(
    text,
    /(pre-?existing|ped)/i,
    /[0-9]+\s*(month|year)/i
  );
  const pedMatch = pedLine.match(/([0-9]+)\s*(month|year)/i);
  if (pedMatch) {
    const val = Number(pedMatch[1]);
    const months = /year/i.test(pedMatch[2]) ? val * 12 : val;
    if (months > 36) {
      flags.push({
        id: 'ped-cap',
        severity: 'high',
        ruleRef: 'IRDAI Cap: Max 36 Months',
        titleEn: `PED Waiting Period Too Long: ${months} Months (Exceeds 36-Month Cap)`,
        titleHi: `PED Waiting Period ${months} mahine hai (IRDAI max limit: 36 mahine)`,
        summaryEn: `IRDAI caps pre-existing disease waiting periods at 36 months (3 years). Ask the insurer to endorse the policy down from ${months} months to 36 months at renewal or before purchase.`,
        summaryHi: `Purani bimari (PED) ka maximum waiting period 36 mahine (3 saal) ho sakta hai. Policy me ${months} mahine likha hai. Isse sudharwayein.`,
        quote: pedLine,
      });
    } else {
      passed.push({
        id: 'ped-ok',
        label: `PED waiting period (${months} months) is within IRDAI's 36-month cap.`,
      });
    }
  }

  // 2) Room-rent cap & proportionate deduction
  const roomLine = findLineWithValue(
    text,
    /(room[\s-]*rent|proportionate\s*deduction|proportional\s*deduction)/i,
    /(1%|sum\s*insured|doctor|surgery|icu|diagnostics|rs\.?|₹)/i
  );
  if (roomLine) {
    flags.push({
      id: 'room-rent-cap',
      severity: 'medium',
      ruleRef: 'Claim Shock Warning',
      titleEn: 'Room-Rent Cap + Proportionate Deduction Trap',
      titleHi: 'Room-Rent Cap se poora hospital bill kat sakta hai!',
      summaryEn:
        'A room rent cap triggers proportionate deductions across doctor fees, surgery, ICU, and diagnostics, not just the room bill. Upgrading slightly above the cap can cut claim payout by 30% to 50%.',
      summaryHi:
        'Agar aap capped limit se upar wala room lete hain, toh doctor fees, surgery aur tests par bhi proportionate deduction kat jayega, sirf room rent par nahi.',
      quote: roomLine,
    });
  } else {
    passed.push({
      id: 'room-ok',
      label: 'No restrictive room-rent proportionate deduction language spotted.',
    });
  }

  // 3) Free-look window check (< 30 days)
  const freeLookLine = findLineWithValue(
    text,
    /free[\s-]*look/i,
    /[0-9]+\s*day/i
  );
  const freeLookMatch = freeLookLine.match(/([0-9]+)\s*day/i);
  if (freeLookMatch && Number(freeLookMatch[1]) < 30) {
    flags.push({
      id: 'free-look',
      severity: 'medium',
      ruleRef: 'IRDAI 30-Day Free-Look Rule',
      titleEn: `Outdated Free-Look Window: ${freeLookMatch[1]} Days (Verify 30-Day Right)`,
      titleHi: `Free-Look Period ${freeLookMatch[1]} din likha hai (30 din hona chahiye)`,
      summaryEn:
        'Health policyholders are entitled to a 30-day free-look period to review terms and cancel for a refund (minus proportionate risk/medical charges) if clauses feel unfair.',
      summaryHi:
        'Aapko policy milne ke baad 30 din ka free-look window milta hai jisme pasand na aane par cancel kar sakte hain.',
      quote: freeLookLine,
    });
  }

  // 4) Cashless Pre-Auth (1 hr) & Final Discharge (3 hrs)
  const cashlessLine = findLineWithValue(
    text,
    /(pre-?auth|cashless|final\s*discharge)/i,
    /[0-9]+\s*hour/i
  );
  const preAuthMatch = cashlessLine.match(/([0-9]+)\s*hour/i);
  if (preAuthMatch && Number(preAuthMatch[1]) > 1) {
    flags.push({
      id: 'cashless-sla',
      severity: 'low',
      ruleRef: 'IRDAI Cashless SLA: 1-Hr Pre-Auth / 3-Hr Discharge',
      titleEn: 'Slow Cashless SLA Listed: Remind Hospital Desk of 1 Hr / 3 Hr Rule',
      titleHi: 'Cashless Approval SLA slow hai (1 ghanta pre-auth / 3 ghanta discharge)',
      summaryEn:
        'Under IRDAI Master Circular norms, insurers must decide cashless pre-authorization requests within 1 hour and final discharge authorization within 3 hours.',
      summaryHi:
        'IRDAI niyam ke mutabik insurer ko 1 ghante me cashless pre-auth aur 3 ghante me final discharge approval dena hota hai.',
      quote: cashlessLine,
    });
  }

  return { flags, passed };
}

// ---------------------------------------------------------------------------
// Bank Statement CSV Parser (date, description, debit, credit)
// ---------------------------------------------------------------------------

function splitCSVLine(line) {
  const result = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
}

function cleanAmount(raw) {
  if (!raw) return 0;
  const cleaned = String(raw).replace(/[₹,\s"INR]/gi, '');
  const n = Number(cleaned);
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function monthKeyFromDate(rawDate) {
  const s = String(rawDate || '').trim();
  let m = s.match(/(\d{4})[-/](\d{1,2})[-/](\d{1,2})/);
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}`;
  m = s.match(/(\d{1,2})[-/](\d{1,2})[-/](\d{4})/);
  if (m) return `${m[3]}-${m[2].padStart(2, '0')}`;
  return 'unknown';
}

export function parseBankStatementCSV(csvText) {
  const lines = String(csvText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { ok: false, error: 'CSV needs a header row and at least one transaction row.' };
  }

  const headers = splitCSVLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = headers.findIndex((h) => h.includes('date'));
  const descIdx = headers.findIndex(
    (h) => h.includes('desc') || h.includes('narr') || h.includes('partic') || h.includes('remark')
  );
  const debitIdx = headers.findIndex(
    (h) => h.includes('debit') || h.includes('withdraw') || h === 'dr'
  );
  const creditIdx = headers.findIndex(
    (h) => h.includes('credit') || h.includes('deposit') || h === 'cr'
  );

  if (descIdx === -1 || (debitIdx === -1 && creditIdx === -1)) {
    return {
      ok: false,
      error: 'Expected columns: date, description, debit, credit.',
    };
  }

  let totalCredits = 0;
  let totalHousehold = 0;
  let totalDining = 0;
  let totalCardSpend = 0;
  let totalEmis = 0;
  const detectedEmis = [];
  const monthSet = new Set();
  const rowsParsed = [];

  for (let i = 1; i < lines.length; i += 1) {
    const cols = splitCSVLine(lines[i]);
    if (cols.length < 2) continue;

    const date = dateIdx >= 0 ? cols[dateIdx] : '';
    const desc = (cols[descIdx] || '').trim();
    const debit = debitIdx >= 0 ? cleanAmount(cols[debitIdx]) : 0;
    const credit = creditIdx >= 0 ? cleanAmount(cols[creditIdx]) : 0;
    const mk = monthKeyFromDate(date);
    if (mk !== 'unknown') monthSet.add(mk);

    const lower = desc.toLowerCase();
    let category = 'household';

    if (credit > 0) {
      totalCredits += credit;
      category = 'income';
    } else if (debit > 0) {
      if (/(emi|home\s*loan|edu(cation)?\s*loan|car\s*loan|personal\s*loan|nach.*loan|ecs.*loan)/i.test(lower)) {
        totalEmis += debit;
        category = 'emi';
        detectedEmis.push({ desc, amount: debit, month: mk });
      } else if (/(credit\s*card|card\s*bill|card\s*payment|amex|cred\s*app)/i.test(lower)) {
        totalCardSpend += debit;
        category = 'card';
      } else if (
        /(swiggy|zomato|netflix|spotify|prime|hotstar|youtube|uber|ola|cafe|coffee|dining|restaurant|movie|bookmyshow)/i.test(
          lower
        )
      ) {
        totalDining += debit;
        category = 'dining';
      } else {
        totalHousehold += debit;
        category = 'household';
      }
    }

    rowsParsed.push({ date, desc, debit, credit, category });
  }

  const monthCount = Math.max(1, monthSet.size);
  const monthlyIncome = Math.round(totalCredits / monthCount);
  const monthlyHousehold = Math.round(totalHousehold / monthCount);
  const monthlyDining = Math.round(totalDining / monthCount);
  const monthlyCardSpend = Math.round(totalCardSpend / monthCount);
  const monthlyEmiTotal = Math.round(totalEmis / monthCount);

  // Require the same charge in distinct months. Keep raw narrations out of storage.
  const repeats = new Map();
  for (const { date, desc, debit, category } of rowsParsed) {
    if (!debit || category === 'emi' || category === 'card') continue;
    const month = monthKeyFromDate(date);
    const label = desc.match(/\b(?:netflix|spotify|hotstar|youtube premium|amazon prime|subscription|maintenance fee|service charge|bank charge|late fee|sms charge|annual fee|autopay)\b/i)?.[0];
    if (!label || month === 'unknown') continue;
    const key = desc.toLowerCase() + '|' + debit;
    if (!repeats.has(key)) repeats.set(key, { label, debit, months: new Set() });
    repeats.get(key).months.add(month);
  }
  const recurring = Array.from(repeats.values()).filter(r=>r.months.size>=2)
    .map(r=>({label:r.label, debit:r.debit, months:r.months.size}))
    .sort((a,b)=>b.debit-a.debit).slice(0,10);

  return {
    ok: true,
    recurring,
    rowCount: rowsParsed.length,
    monthCount,
    monthlyIncome,
    monthlyHousehold,
    monthlyDining,
    monthlyCardSpend,
    monthlyEmiTotal,
    detectedEmisCount: detectedEmis.length,
    detectedEmisSample: Array.from(new Set(detectedEmis.map((e) => e.desc))).slice(0, 4),
    previewRows: rowsParsed.slice(0, 6),
  };
}

// ---------------------------------------------------------------------------
// Step 7: Dynamic Regulatory Updates Matcher, Audio Script & Bank Emails
// ---------------------------------------------------------------------------

export function evaluateRegulatoryUpdates(profile, lenderProfiles = []) {
  const loans = Array.isArray(profile?.loans) ? profile.loans : [];
  const hasAnyLoan = loans.length > 0;
  const hasFloating2026 = loans.some(
    (l) =>
      (l.rateType === 'Floating' || l.rateType === 'Hybrid') &&
      safeNum(l.sanctionYear, 0) >= 2026
  );
  const hasAnyFloating = loans.some(
    (l) => l.rateType === 'Floating' || l.rateType === 'Hybrid'
  );
  const hasSelfOccHome = loans.some(
    (l) => l.type === 'Home' && l.occupancy !== 'rented'
  );
  const hasEduLoan = loans.some((l) => l.type === 'Education');
  const isNewRegime = profile?.taxRegime !== 'old';
  const hasHfc = lenderProfiles.some((lp) => lp.isHFC);
  const hasBankOrNbfc = lenderProfiles.some((lp) => !lp.isHFC);

  return REGULATORY_UPDATES.map((item) => {
    let matched = false;
    let reasonEn = '';
    let reasonHi = '';

    switch (item.matchType) {
      case 'floating_2026':
        matched = hasFloating2026;
        reasonEn = matched
          ? 'Matches your floating/hybrid loan sanctioned on or after Jan 1, 2026.'
          : hasAnyFloating
          ? 'Muted: your floating loan was sanctioned before 2026 (check renewal date).'
          : 'Muted: you have no floating-rate loan in your profile.';
        reasonHi = matched
          ? 'Aapke 2026 floating/hybrid loan par seedha laagu hota hai.'
          : hasAnyFloating
          ? 'Muted: aapka floating loan 2026 se pehle ka hai (renewal check karein).'
          : 'Muted: aapke paas koi floating-rate loan nahi hai.';
        break;
      case 'has_loan':
        matched = hasAnyLoan;
        reasonEn = matched
          ? `Matches your ${loans.length} active loan${loans.length > 1 ? 's' : ''}. Verify every fee against your KFS.`
          : 'Muted: no active loans added yet.';
        reasonHi = matched
          ? `Aapke ${loans.length} active loan par laagu. Har fee KFS se match karein.`
          : 'Muted: koi active loan profile me nahi hai.';
        break;
      case 'new_regime_tax_loan':
        matched = isNewRegime && (hasSelfOccHome || hasEduLoan);
        reasonEn = matched
          ? 'Matches your New Tax Regime + active self-occupied home / education loan.'
          : !isNewRegime
          ? 'Muted: you selected Old Tax Regime (where Sec 129 / home deductions remain available).'
          : 'Muted: no self-occupied home or education loan detected.';
        reasonHi = matched
          ? 'New Tax Regime aur aapke home/education loan par seedha asar padta hai.'
          : !isNewRegime
          ? 'Muted: aap Old Tax Regime par hain (jahan deduction mil sakti hai).'
          : 'Muted: koi self-occupied home ya education loan nahi hai.';
        break;
      case 'has_lender':
        matched = hasAnyLoan || safeNum(cardTotals(profile).revolvingBalance) > 0;
        if (matched && hasHfc && hasBankOrNbfc) {
          reasonEn = 'Split routing active: Banks/NBFCs → RB-IOS 2026; HFC → NHB GRIDS.';
          reasonHi = 'Split routing: Bank/NBFC → RB-IOS 2026; HFC → NHB GRIDS.';
        } else if (matched && hasHfc) {
          reasonEn = 'Matches your HFC loan. Escalate via NHB GRIDS (NOT RB-IOS).';
          reasonHi = 'Aapka loan HFC ke paas hai. NHB GRIDS par complaint karein (RB-IOS nahi).';
        } else if (matched) {
          reasonEn = 'Matches your Bank/NBFC accounts. Escalate via RB-IOS 2026 after 30 days.';
          reasonHi = 'Aapke Bank/NBFC par laagu. 30 din baad RB-IOS 2026 (14448) par jaayein.';
        } else {
          reasonEn = 'Muted: no active lender or credit card debt.';
          reasonHi = 'Muted: koi active lender nahi hai.';
        }
        break;
      case 'commercial_only':
      default:
        matched = false;
        reasonEn = 'Muted: applies only to commercial vehicle fleet & corporate GST accounts.';
        reasonHi = 'Muted: sirf commercial fleet / GST business loans ke liye.';
        break;
    }

    return {
      ...item,
      matched,
      reasonEn,
      reasonHi,
      hasHfc,
    };
  });
}

export function buildAudioBriefingScript({ lang, profile, snapshot, rescue }) {
  const surplus = Math.round(snapshot.monthlySurplus);
  const burn = Math.round(rescue.cardTrap.annualBurnOnOverlap);
  const highestLoan = [...snapshot.enrichedLoans].sort(
    (a, b) => safeNum(b.annualRatePercent) - safeNum(a.annualRatePercent)
  )[0];

  if (lang === 'hi') {
    const parts = [
      `Namaste. Ye aapka FinanceGuru summary hai.`,
      `Aapki monthly take-home income ${Math.round(snapshot.takeHomeIncome)} rupaye hai, total bills aur EMI ${Math.round(snapshot.totalOutflow)} rupaye, aur mahine ka surplus ${surplus} rupaye hai.`,
    ];
    if (rescue.cardTrap.active && rescue.cardTrap.hasOverlap) {
      parts.push(
        `Sabse bada alert: aapke paas ${Math.round(rescue.cardTrap.cardRevolving)} rupaye ka credit card balance hai jis par lagbhag ${rescue.cardTrap.cardEffectiveCostPercent.toFixed(1)} percent effective interest lag raha hai, jabki aapki ${rescue.cardTrap.comparedAssetName} sirf ${rescue.cardTrap.assetPostTaxRatePercent.toFixed(2)} percent post-tax kama rahi hai. Isse har saal lagbhag ${burn} rupaye jal rahe hain. Ise sabse pehle zero karein.`
      );
    }
    if (rescue.taxMyth.triggered) {
      parts.push(
        `Dhyaan dein: New Tax Regime me self-occupied home loan aur education loan Section 129 ki tax chhoot nahi milti.`
      );
    }
    if (highestLoan) {
      parts.push(
        `Aapka sabse mehenga floating loan ${highestLoan.type} Loan hai, ${highestLoan.annualRatePercent} percent par. Jab bhi extra paisa daalein, bank ko likhkar bolein ki tenure kam kare, EMI nahi.`
      );
    }
    parts.push(
      `Bank ya NBFC ki complaint 30 din baad RBI Ombudsman 14448 par, aur HFC ki NHB GRIDS par file karein. Dhanyawaad.`
    );
    return parts.join(' ');
  }

  const parts = [
    `Hello. Here is your FinanceGuru private financial summary.`,
    `Your monthly take-home income is ${Math.round(snapshot.takeHomeIncome)} rupees, total bills and EMIs are ${Math.round(snapshot.totalOutflow)} rupees, leaving a monthly surplus of ${surplus} rupees.`,
  ];
  if (rescue.cardTrap.active && rescue.cardTrap.hasOverlap) {
    parts.push(
      `Top priority alert: you are holding ${Math.round(rescue.cardTrap.cardRevolving)} rupees of revolving credit card debt at roughly ${rescue.cardTrap.cardEffectiveCostPercent.toFixed(1)} percent effective annual cost including GST, beside a ${rescue.cardTrap.comparedAssetName} earning just ${rescue.cardTrap.assetPostTaxRatePercent.toFixed(2)} percent post-tax. This burns about ${burn} rupees every year. Clear the card balance first.`
    );
  }
  if (rescue.taxMyth.triggered) {
    parts.push(
      `Tax check: under the New Tax Regime in the Income-tax Act 2025, self-occupied home loan interest and education loan deductions under Section 129 are not available.`
    );
  }
  if (highestLoan) {
    parts.push(
      `Next, direct spare monthly principal to your highest-rate loan, your ${highestLoan.type} Loan at ${highestLoan.annualRatePercent} percent, and instruct the lender in writing to reduce tenure, not EMI.`
    );
  }
  parts.push(
    `If any fee is missing from your Key Facts Statement or a penalty appears on a 2026 floating loan, send the prepared email and keep the 30-day lender window tracked.`
  );
  return parts.join(' ');
}

export function generateBankEmail({
  templateId,
  loan,
  lenderProfile,
  extraMonthly = 10000,
  kfsMismatchAmount = 18000,
  bundledInsuranceAmount = 45000,
  targetRate = 8.15,
}) {
  const lenderName = lenderProfile?.matchedName || loan?.lender || '[Bank / Lender Name]';
  const loanType = loan ? `${loan.type} Loan` : 'Retail Term Loan';
  const principal = loan ? formatINR(loan.principal) : '₹[Principal Amount]';
  const rate = loan ? `${safeNum(loan.annualRatePercent).toFixed(2)}% p.a.` : '[Current Rate]%';
  const portalInfo = lenderProfile?.portal || ESCALATION_PORTALS.RBI;
  const sanctionYear = loan?.sanctionYear || 2026;
  const rateType = loan?.rateType || 'Floating';

  if (templateId === 'kfs-dispute') {
    return {
      subject: `Dispute: Undisclosed Fee / Prepayment Clause on ${loanType} (Ref: KFS & RBI Circulars)`,
      body: `To,
The Grievance Redressal / Principal Nodal Officer,
${lenderName}
Email: ${portalInfo.portalLabel ? lenderProfile?.demoSnapshot?.nodalEmail || '[Nodal Email]' : '[Nodal Email]'}

Subject: Written Dispute Regarding Undisclosed Charges & Prepayment Terms: ${loanType} (${principal})

Dear Sir / Madam,

I hold an individual, non-business ${loanType} (${rateType}, sanctioned ${sanctionYear}) with ${lenderName}, currently carrying a balance of ${principal} at ${rate}.

Upon comparing my Key Facts Statement (KFS) against the Sanction Letter / Loan Agreement, I identified the following discrepancies:
1. Undisclosed fee of ${formatINR(kfsMismatchAmount)} appearing in the Agreement but absent from the KFS. Under RBI/2024-25/18 (effective October 1, 2024), any fee or charge not disclosed in the KFS cannot be recovered from the borrower.
2. Bundled loan-protection insurance (${formatINR(bundledInsuranceAmount)}) marked mandatory/pre-selected, whereas the KFS states insurance is optional.
3. Any prepayment/foreclosure penalty or lock-in on an individual floating-rate non-business loan sanctioned/renewed on or after January 1, 2026 violates RBI/2025-26/64 (0% charge mandated).

Requested Action (within 7 working days):
- Confirm in writing that undisclosed fees will be waived/refunded and optional insurance removed.
- Confirm zero (0%) prepayment and foreclosure penalty in my loan ledger.
- Provide the corrected KFS and updated repayment schedule.

Please treat this as a formal written grievance. If unresolved within 30 days, I reserve my right to escalate to the ${portalInfo.schemeName} at ${portalInfo.portalLabel} (Helpline: ${portalInfo.helpline}).

Regards,
[Your Full Name]
Loan Account No.: [Insert Account Number]
Registered Mobile: [Insert Mobile]`,
    };
  }

  if (templateId === 'spread-revision') {
    return {
      subject: `Request for Floating Rate Spread Revision / Benchmark Reset: ${loanType}`,
      body: `To,
The Branch Manager / Retention Desk,
${lenderName}

Subject: Request for Interest Rate / Spread Revision on Existing ${loanType} (${principal})

Dear Sir / Madam,

I am a regular borrower holding an active ${rateType} ${loanType} with ${lenderName} (outstanding principal: ${principal}, current ROI: ${rate}).

I observe that new/comparable retail borrowers with strong repayment track records are being offered rates closer to ${safeNum(targetRate).toFixed(2)}% p.a. Given my clean repayment history, I request you to:
1. Share my current external benchmark rate (EBLR/RBLR), credit spread, and next reset date.
2. Review and reduce the applicable spread on my loan account to align with current prevailing offers.
3. Retain my existing monthly EMI and apply any reduction toward TENURE REDUCTION (not EMI reduction), and issue the updated amortization schedule in writing.

Please confirm applicable conversion terms (if any) in writing before debiting any fee, noting that under RBI/2024-25/18 all charges must be transparently disclosed upfront.

Regards,
[Your Full Name]
Loan Account No.: [Insert Account Number]
Registered Mobile: [Insert Mobile]`,
    };
  }

  // Default: Apply extra principal toward Tenure Reduction (not EMI)
  return {
    subject: `Instruction: Apply Extra Principal Payment Toward TENURE REDUCTION (${loanType})`,
    body: `To,
The Loan Servicing Manager,
${lenderName}

Subject: Written Standing Instruction: Apply Part Prepayment Toward Tenure Reduction (NOT EMI Reduction)

Dear Sir / Madam,

I hold a ${rateType} ${loanType} with ${lenderName} (current principal: ${principal}, current interest rate: ${rate}, sanctioned ${sanctionYear}).

I plan to make an extra principal part-prepayment of ${formatINR(extraMonthly)}/month (or equivalent lump-sum tranche). Please take this written instruction on record:

1. Apply 100% of every extra payment strictly toward principal reduction.
2. Keep my existing monthly EMI UNCHANGED and opt for TENURE REDUCTION (NOT EMI reduction) so that total interest outflow is minimized.
3. Confirm NIL (0%) prepayment / part-payment charges under RBI/2025-26/64 (for individual non-business floating-rate loans sanctioned/renewed on or after Jan 1, 2026).
4. Share the revised Loan Amortization / Repayment Schedule in writing reflecting the shortened remaining tenure within 7 working days.

Thank you for your prompt confirmation. Should this request remain unaddressed beyond 30 days, I will escalate via ${portalInfo.schemeName} (${portalInfo.portalLabel} | Helpline: ${portalInfo.helpline}).

Regards,
[Your Full Name]
Loan Account No.: [Insert Account Number]
Registered Mobile: [Insert Mobile]`,
  };
}
