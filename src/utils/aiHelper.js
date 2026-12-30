/**
 * Free, ready-to-use AI Bot helper (zero API key, zero backend).
 * Uses Pollinations free public text endpoint with a fast timeout and
 * falls back seamlessly to RupeeGuard's deterministic financial plan builder
 * so the bot ALWAYS replies and generates a concrete plan even offline.
 */

import { computeProfileTotals, simulatePrepayment, formatINR } from './financeMath.js';

/**
 * Deterministically builds a ranked 1-to-4 financial action plan from live profile numbers.
 */
export function buildPersonalizedPlan(profile) {
  const totals = computeProfileTotals(profile);
  const steps = [];

  // 1. High-interest Credit Card Debt
  if (totals.cardRevolving > 0) {
    const fdAmount = Number(profile.assets?.fdAmount || 0);
    const overlap = Math.min(totals.cardRevolving, fdAmount);
    steps.push({
      priority: 1,
      tag: 'Urgent',
      title: `Clear ${formatINR(totals.cardRevolving)} unpaid credit card balance`,
      detail:
        overlap > 0
          ? `Use ${formatINR(overlap)} from your lower-yield FD to stop ~${formatINR(totals.annualCardCost)}/yr in card interest + 18% GST.`
          : `Direct your monthly surplus (${formatINR(Math.max(0, totals.monthlyLeft))}/mo) to clear card debt first (~42% APR + 18% GST).`,
    });
  }

  // 2. Surplus / Deficit & Emergency Buffer
  const essentialMonthly = Math.max(1, totals.bills + totals.totalEmi);
  const target3Mo = essentialMonthly * 3;
  const liquidPool =
    Number(profile.assets?.savingsCash || 0) + Number(profile.assets?.fdAmount || 0);

  if (totals.monthlyLeft < 0) {
    steps.push({
      priority: steps.length + 1,
      tag: 'Fix Deficit',
      title: `Close ${formatINR(Math.abs(totals.monthlyLeft))}/mo cashflow deficit`,
      detail: `Trim discretionary lifestyle spend (${formatINR(totals.lifestyleTotal)}/mo) before committing to new EMIs or investments.`,
    });
  } else if (liquidPool < target3Mo) {
    const gap = Math.max(0, target3Mo - liquidPool);
    steps.push({
      priority: steps.length + 1,
      tag: 'Safety Net',
      title: `Build 3-month emergency buffer (+${formatINR(gap)})`,
      detail: `Keep ${formatINR(target3Mo)} liquid across savings/FD to cover 3 months of bills & EMIs (${formatINR(essentialMonthly)}/mo).`,
    });
  } else {
    steps.push({
      priority: steps.length + 1,
      tag: 'Healthy',
      title: `Emergency buffer covered (${(liquidPool / essentialMonthly).toFixed(1)} months)`,
      detail: `You have ${formatINR(totals.monthlyLeft)}/mo leftover surplus ready to deploy.`,
    });
  }

  // 3. Loan Prepayment (Highest Rate Loan)
  if (totals.loanSummaries.length > 0) {
    const sorted = [...totals.loanSummaries].sort(
      (a, b) => Number(b.annualRatePercent) - Number(a.annualRatePercent)
    );
    const topLoan = sorted[0];
    const extra = Math.min(10000, Math.max(2000, Math.round(Math.max(0, totals.monthlyLeft) * 0.5)));
    const sim = simulatePrepayment(
      topLoan.principal,
      topLoan.annualRatePercent,
      topLoan.remainingMonths,
      extra,
      totals.monthlyLeft
    );
    steps.push({
      priority: steps.length + 1,
      tag: 'Save Interest',
      title: `Prepay ${topLoan.type} Loan (${Number(topLoan.annualRatePercent).toFixed(2)}% p.a.)`,
      detail:
        sim.ok && sim.interestSaved > 0
          ? `Adding ${formatINR(extra)}/mo with "Reduce Tenure" saves ${formatINR(sim.interestSaved)} in interest and cuts ${sim.monthsSaved} months.`
          : `Instruct your lender in writing to apply extra principal toward "Reduce Tenure" (not EMI).`,
    });
  }

  // 4. Tax Regime & Fine-Print Shield
  const hasHomeOrEdu = (profile.loans || []).some(
    (l) => l.type === 'Home' || l.type === 'Education'
  );
  if (profile.taxRegime === 'new' && hasHomeOrEdu) {
    steps.push({
      priority: steps.length + 1,
      tag: 'Tax Check',
      title: 'New Tax Regime blocks loan interest deductions',
      detail:
        'Under Income-tax Act 2025, self-occupied home & education loan (Sec 129) deductions are not available in New Regime. Compare Old vs. New before filing.',
    });
  } else {
    steps.push({
      priority: steps.length + 1,
      tag: 'Protect',
      title: 'Audit your KFS vs. Sanction Letter',
      detail:
        'Check for undisclosed fees (RBI/2024-25/18) and zero prepayment penalty on 2026+ floating individual loans (RBI/2025-26/64).',
    });
  }

  return steps;
}

function buildLocalFallbackReply(userMessage, profile, planSteps) {
  const totals = computeProfileTotals(profile);
  const q = String(userMessage || '').toLowerCase();

  if (/\b(tax|regime|old|new|80e|129|slab)\b/.test(q)) {
    return `You are on the ${profile.taxRegime === 'old' ? 'Old' : 'New'} Tax Regime (${Math.round(
      (profile.taxSlab || 0) * 100
    )}% slab). Remember that in New Regime, self-occupied home loan and education loan (Sec 129) interest deductions do not apply. Here is your updated action plan:`;
  }

  if (/\b(prepay|emi|tenure|loan|interest|save)\b/.test(q) && totals.loanSummaries.length > 0) {
    const top = totals.loanSummaries[0];
    return `With ${formatINR(totals.monthlyLeft)}/mo left after bills and EMIs, your best lever is prepaying your ${top.type} Loan (${top.annualRatePercent}%) and telling the bank to "Reduce Tenure, not EMI." Here is your step-by-step plan:`;
  }

  if (/\b(card|credit|debt)\b/.test(q) && totals.cardRevolving > 0) {
    return `Your ${formatINR(totals.cardRevolving)} unpaid card balance costs roughly ${formatINR(
      totals.annualCardCost
    )}/yr (42% APR + 18% GST). Clearing this beats every FD or savings return. Here is your plan:`;
  }

  return `Based on ${formatINR(totals.monthlyIncome)}/mo income, ${formatINR(
    totals.totalOutflow
  )}/mo outflow, and ${formatINR(totals.monthlyLeft)}/mo left, here is your personalized RupeeGuard plan:`;
}

/**
 * Queries the free zero-key Pollinations AI endpoint with a 5.5s timeout,
 * falling back cleanly to the deterministic local advisor if offline/unavailable.
 */
export async function askFreeAiBot({ userMessage, profile, history = [] }) {
  const totals = computeProfileTotals(profile);
  const planSteps = buildPersonalizedPlan(profile);

  const summaryContext = {
    monthlyIncome: totals.monthlyIncome,
    bills: totals.bills,
    lifestyle: totals.lifestyleTotal,
    totalEmi: totals.totalEmi,
    monthlyLeft: totals.monthlyLeft,
    taxRegime: profile.taxRegime,
    creditCardRevolving: totals.cardRevolving,
    loans: totals.loanSummaries.map((l) => ({
      type: l.type,
      principal: l.principal,
      rate: l.annualRatePercent,
      monthsLeft: l.remainingMonths,
      emi: l.computedEmi,
    })),
    computedPlanTop2: planSteps.slice(0, 2).map((s) => s.title),
  };

  const recent = history
    .slice(-4)
    .map((m) => `${m.role === 'user' ? 'User' : 'Bot'}: ${m.text}`)
    .join('\n');

  const prompt = `You are RupeeGuard's friendly, concise Indian personal finance helper.
User's live financial snapshot: ${JSON.stringify(summaryContext)}
Recent chat:
${recent}
User just asked: "${userMessage}"

Reply in 2 to 3 clear, practical sentences using Indian Rupee formatting (₹) and their exact numbers above. Do not use em-dashes. End by introducing the action plan shown below.`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5500);
    const res = await fetch('https://text.pollinations.ai/', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        messages: [
          {
            role: 'system',
            content:
              'You are RupeeGuard, a concise Indian personal finance assistant. Never invent numbers.',
          },
          { role: 'user', content: prompt },
        ],
        model: 'openai',
      }),
    });
    clearTimeout(timer);

    if (res.ok) {
      const text = (await res.text()).trim();
      if (text && text.length > 15 && !text.startsWith('<!doctype')) {
        return {
          reply: text.replace(/—|–/g, ', '),
          planSteps,
          source: 'free-ai',
        };
      }
    }
  } catch {
    // Offline or timeout: fall through seamlessly to deterministic local advisor
  }

  return {
    reply: buildLocalFallbackReply(userMessage, profile, planSteps),
    planSteps,
    source: 'local-advisor',
  };
}

