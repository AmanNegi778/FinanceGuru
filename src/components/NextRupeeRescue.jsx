import React, { useState } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  ArrowRightLeft,
  ShieldAlert,
  CheckCircle2,
  Flame,
  Info,
} from 'lucide-react';
import { formatINR } from '../utils/financeEngine';

export default function NextRupeeRescue({ rescue }) {
  const [showCardMath, setShowCardMath] = useState(false);
  const [showOdMath, setShowOdMath] = useState(false);
  const [showTaxMath, setShowTaxMath] = useState(false);

  const { cardTrap, trafficMatrix, homeLoanOdTip, taxMyth, surplusPlan } = rescue;

  return (
    <section
      id="step-rescue"
      className="bg-transparent py-8 sm:py-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-rose-600 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-white">
            <span>Step 3 · Stand-Out Engine</span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Next-Rupee Rescue
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Our deterministic Debt vs. FD/Bond Traffic Cop compares every asset’s post tax yield against every debt’s true cost, and ranks your exact #1 to #4 money moves.
          </p>
        </div>

        {/* #1 RED BANNER: Revolving Credit Card Trap Alert */}
        {cardTrap.active ? (
          <div className="mb-6 overflow-hidden rounded-2xl border-2 border-rose-300 bg-gradient-to-br from-rose-50 via-white to-rose-50/70 shadow-sm">
            <div className="p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
                <div className="flex items-start gap-3.5">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-600 text-white shadow-sm">
                    <Flame className="h-5.5 w-5.5" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-rose-600 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wide text-white">
                        Priority #1 Alert
                      </span>
                      <span className="text-xs font-semibold text-rose-700">
                        Revolving Credit Card Trap
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-lg font-extrabold text-slate-900 sm:text-xl">
                      {cardTrap.hasOverlap ? (
                        <>
                          You are burning{' '}
                          <span className="text-rose-700 underline decoration-rose-300 decoration-2 underline-offset-4">
                            ~{formatINR(cardTrap.annualBurnOnOverlap)}/year
                          </span>{' '}
                          on overlapping Card Debt vs. {cardTrap.comparedAssetName}
                        </>
                      ) : (
                        <>
                          Carrying {formatINR(cardTrap.cardRevolving)} card debt costs{' '}
                          <span className="text-rose-700">
                            {formatINR(cardTrap.annualCardCostTotal)}/year
                          </span>{' '}
                          incl. GST
                        </>
                      )}
                    </h3>
                    <p className="mt-1.5 max-w-3xl text-sm leading-relaxed text-slate-700">
                      {cardTrap.hasOverlap
                        ? `You are holding a ${cardTrap.comparedAssetPreTaxRate.toFixed(2)}% ${cardTrap.comparedAssetName} (earning only ${cardTrap.assetPostTaxRatePercent.toFixed(2)}% after tax) right beside ${formatINR(cardTrap.cardRevolving)} of revolving credit card debt costing ${cardTrap.cardAprPercent.toFixed(1)}% APR + 18% GST (${cardTrap.cardEffectiveCostPercent.toFixed(2)}% p.a. effective). Break the overlapping ${formatINR(cardTrap.overlapAmount)} slice to kill this leak immediately.`
                        : `At ${cardTrap.cardMonthlyRate}%/mo (${cardTrap.cardAprPercent.toFixed(1)}% APR + 18% GST = ${cardTrap.cardEffectiveCostPercent.toFixed(2)}% effective), clear this revolving balance before investing a single rupee elsewhere.`}
                    </p>
                  </div>
                </div>

                {cardTrap.hasOverlap && (
                  <div className="shrink-0 rounded-xl border border-rose-200 bg-white px-4 py-3 text-center shadow-xs lg:min-w-[180px]">
                    <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      Annual Net Loss
                    </span>
                    <span className="mt-0.5 block font-mono text-2xl font-extrabold text-rose-700 tabular-nums">
                      {formatINR(cardTrap.annualBurnOnOverlap)}
                    </span>
                    <span className="block text-[11px] font-medium text-rose-600">
                      Spread: {cardTrap.spreadPercent.toFixed(2)}% p.a.
                    </span>
                  </div>
                )}
              </div>

              {/* Expandable Exact Math */}
              <button
                type="button"
                onClick={() => setShowCardMath((s) => !s)}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 transition hover:bg-rose-50 cursor-pointer"
              >
                {showCardMath ? (
                  <ChevronUp className="h-3.5 w-3.5" />
                ) : (
                  <ChevronDown className="h-3.5 w-3.5" />
                )}
                <span>{showCardMath ? 'Hide exact math' : 'See the exact math'}</span>
              </button>

              {showCardMath && (
                <div className="mt-3 rounded-xl border border-rose-200 bg-white p-4 font-mono text-xs leading-relaxed text-slate-800">
                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div>
                      <p className="mb-1 font-sans text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                        {cardTrap.comparedAssetName} Post-Tax Return on {formatINR(cardTrap.overlapAmount)}
                      </p>
                      <p>
                        Effective marginal tax = {rescue.taxSlabPercent.toFixed(0)}% × 1.04 (cess) ={' '}
                        <strong>{(rescue.effectiveTaxRate * 100).toFixed(2)}%</strong>
                      </p>
                      <p>
                        Post-tax yield = {cardTrap.comparedAssetPreTaxRate.toFixed(2)}% × (1 −{' '}
                        {rescue.effectiveTaxRate.toFixed(3)}) ={' '}
                        <strong>{cardTrap.assetPostTaxRatePercent.toFixed(4)}%</strong>
                      </p>
                      <p className="mt-1 text-emerald-800">
                        Annual return = {formatINR(cardTrap.overlapAmount)} ×{' '}
                        {cardTrap.assetPostTaxRatePercent.toFixed(4)}% ={' '}
                        <strong>{formatINR(cardTrap.annualAssetPostTaxReturn, 2)}</strong>
                      </p>
                    </div>
                    <div>
                      <p className="mb-1 font-sans text-[11px] font-bold uppercase tracking-wider text-rose-700">
                        Credit Card Cost (+18% GST) on {formatINR(cardTrap.overlapAmount)}
                      </p>
                      <p>
                        Annual APR = {cardTrap.cardMonthlyRate.toFixed(2)}%/mo × 12 ={' '}
                        <strong>{cardTrap.cardAprPercent.toFixed(2)}%</strong>
                      </p>
                      <p>
                        With 18% GST = {cardTrap.cardAprPercent.toFixed(2)}% × 1.18 ={' '}
                        <strong>{cardTrap.cardEffectiveCostPercent.toFixed(2)}%</strong>
                      </p>
                      <p className="mt-1 text-rose-800">
                        Base ({formatINR(cardTrap.annualCardInterestBaseOnly, 0)}) + GST ({formatINR(cardTrap.annualCardGstOnly, 0)}) ={' '}
                        <strong>{formatINR(cardTrap.annualCardInterestPlusGst, 2)}</strong>
                      </p>
                    </div>
                  </div>
                  <div className="mt-3 border-t border-slate-200 pt-2.5 text-rose-900">
                    <strong>
                      Net Rupees Burned / Year = {formatINR(cardTrap.annualCardInterestPlusGst, 2)} −{' '}
                      {formatINR(cardTrap.annualAssetPostTaxReturn, 2)} ={' '}
                      {formatINR(cardTrap.annualBurnOnOverlap)}/year
                    </strong>
                  </div>
                </div>
              )}
            </div>
          </div>
        ) : (
          <div className="mb-6 flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-700" />
            <span>
              <strong>Zero revolving credit card debt!</strong> Keep paying your statement in full each month to stay out of the 42% APR + 18% GST trap.
            </span>
          </div>
        )}

        {/* Middle Grid: Bank Twin OD Tip + Tax-Myth Buster */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Card 2: "Bank Twin" Home Loan Overdraft Tip */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-700">
                  <ArrowRightLeft className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-700">
                    “Bank Twin” Overdraft Option
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    Home Loan Interest-Saver / OD Link
                  </h3>
                </div>
              </div>
              {homeLoanOdTip?.applicable && (
                <span className="shrink-0 rounded-full bg-blue-100 px-2.5 py-1 text-xs font-bold text-blue-900 tabular-nums">
                  ~{formatINR(homeLoanOdTip.netAnnualAdvantage)}/yr
                </span>
              )}
            </div>

            {homeLoanOdTip ? (
              <>
                <p className="mt-3 text-sm leading-relaxed text-slate-600">
                  {`You have ${formatINR(homeLoanOdTip.parkedCash)} sitting in a ${homeLoanOdTip.savingsRate.toFixed(2)}% savings account (${homeLoanOdTip.savingsPostTax.toFixed(2)}% post tax) while paying ${homeLoanOdTip.loanRate.toFixed(2)}% on your Home Loan. Linking a Home Loan Overdraft / Interest Saver variant (SBI Maxgain style) computes daily interest on (Loan minus Parked Cash) while keeping your emergency cash fully withdrawable.`}
                </p>
                <div className="mt-3 rounded-xl border border-blue-100 bg-blue-50/70 p-3 text-xs text-blue-900">
                  <strong className="flex items-center gap-1.5">
                    <Info className="h-3.5 w-3.5" />
                    Watch the spread fee:
                  </strong>
                  <span className="mt-0.5 block">
                    Many banks charge 0.15% to 0.35% higher ROI on OD variants. Compare against your average idle cash before switching.
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowOdMath((s) => !s)}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                >
                  {showOdMath ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  {showOdMath ? 'Hide math' : 'See the exact math'}
                </button>
                {showOdMath && (
                  <div className="mt-2 rounded-lg bg-slate-50 p-3 font-mono text-xs text-slate-800">
                    <p>Loan interest avoided: {formatINR(homeLoanOdTip.parkedCash)} × {homeLoanOdTip.loanRate.toFixed(2)}% = <strong>{formatINR(homeLoanOdTip.annualInterestAvoided)}/yr</strong></p>
                    <p>Savings earned (post-tax): {formatINR(homeLoanOdTip.parkedCash)} × {homeLoanOdTip.savingsPostTax.toFixed(2)}% = <strong>{formatINR(homeLoanOdTip.annualSavingsPostTaxEarned)}/yr</strong></p>
                    <p className="mt-1 border-t border-slate-200 pt-1 text-blue-900">
                      Net annual advantage: <strong>{formatINR(homeLoanOdTip.netAnnualAdvantage)}/yr</strong> (spread {homeLoanOdTip.netSpreadPercent.toFixed(2)}%)
                    </p>
                  </div>
                )}
              </>
            ) : (
              <p className="mt-3 text-sm text-slate-500">
                Add both a Home Loan and Savings Account balance in Step 1 to evaluate the linked Interest-Saver Overdraft opportunity.
              </p>
            )}
          </div>

          {/* Card 3: Tax-Myth Buster (Income-tax Act, 2025) */}
          <div
            className={`rounded-2xl border p-5 shadow-xs sm:p-6 ${
              taxMyth.triggered
                ? 'border-amber-300 bg-amber-50/50'
                : 'border-slate-200 bg-white'
            }`}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                    taxMyth.triggered
                      ? 'bg-amber-500 text-white'
                      : 'bg-emerald-50 text-emerald-700'
                  }`}
                >
                  {taxMyth.triggered ? (
                    <ShieldAlert className="h-4.5 w-4.5" />
                  ) : (
                    <CheckCircle2 className="h-4.5 w-4.5" />
                  )}
                </div>
                <div>
                  <span
                    className={`text-[11px] font-bold uppercase tracking-wider ${
                      taxMyth.triggered ? 'text-amber-800' : 'text-emerald-700'
                    }`}
                  >
                    Tax-Myth Buster · Income-tax Act, 2025
                  </span>
                  <h3 className="text-base font-bold text-slate-900">
                    {taxMyth.taxRegime === 'new'
                      ? 'New Tax Regime Deduction Trap'
                      : 'Old Tax Regime Deductions Active'}
                  </h3>
                </div>
              </div>
              <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold uppercase text-slate-800 border border-slate-200">
                {taxMyth.taxRegime} Regime
              </span>
            </div>

            {taxMyth.taxRegime === 'new' ? (
              <>
                <p className="mt-3 text-sm leading-relaxed text-slate-700">
                  Under the New Tax Regime (Income tax Act, 2025, effective April 1, 2026), self occupied home loan interest deductions and education loan interest deductions (Section 129, formerly Section 80E) are NOT available. Do not fall for the “your effective rate is ~6% after tax!” sales pitch.
                </p>

                <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {taxMyth.hasSelfOccupiedHome && (
                    <div className="rounded-xl border border-amber-200 bg-white p-3 text-xs">
                      <span className="block font-bold text-slate-900">Self-Occupied Home Loan</span>
                      <span className="mt-0.5 block text-slate-600 tabular-nums">
                        Sales myth: <del>{taxMyth.homeMythRate.toFixed(2)}%</del> → Actual:{' '}
                        <strong className="text-rose-700">
                          {taxMyth.selfOccupiedHomeRate.toFixed(2)}%
                        </strong>
                      </span>
                    </div>
                  )}
                  {taxMyth.hasEduLoan && (
                    <div className="rounded-xl border border-amber-200 bg-white p-3 text-xs">
                      <span className="block font-bold text-slate-900">Education Loan (Sec 129)</span>
                      <span className="mt-0.5 block text-slate-600 tabular-nums">
                        Sales myth: <del>{taxMyth.eduMythRate.toFixed(2)}%</del> → Actual:{' '}
                        <strong className="text-rose-700">
                          {taxMyth.eduLoanRate.toFixed(2)}%
                        </strong>
                      </span>
                    </div>
                  )}
                </div>

                {taxMyth.hasRentedHome && (
                  <p className="mt-2.5 text-xs text-slate-600">
                    Note: You marked a Home Loan as <strong>Rented</strong>. Interest offset rules against rental income differ from self occupied homes. Confirm with your CA.
                  </p>
                )}

                <button
                  type="button"
                  onClick={() => setShowTaxMath((s) => !s)}
                  className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-amber-900 hover:underline cursor-pointer"
                >
                  {showTaxMath ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  {showTaxMath ? 'Hide math' : 'See the exact math'}
                </button>
                {showTaxMath && (
                  <div className="mt-2 rounded-lg bg-white p-3 font-mono text-xs text-slate-800 border border-amber-200">
                    {taxMyth.hasSelfOccupiedHome && (
                      <p>
                        Home Yr 1 interest ≈ {formatINR(taxMyth.yearOneHomeInterest)}. Old regime capped tax deduction (₹2L × {(taxMyth.effectiveTaxRate * 100).toFixed(1)}%):{' '}
                        <strong>{formatINR(taxMyth.hypotheticalOldHomeTaxSaved)}/yr</strong> (<strong>₹0</strong> in New Regime)
                      </p>
                    )}
                    {taxMyth.hasEduLoan && (
                      <p className="mt-1">
                        Edu Yr 1 interest ≈ {formatINR(taxMyth.yearOneEduInterest)}. Old regime Sec 129 deduction ({(taxMyth.effectiveTaxRate * 100).toFixed(1)}%):{' '}
                        <strong>{formatINR(taxMyth.hypotheticalOldEduTaxSaved)}/yr</strong> (<strong>₹0</strong> in New Regime)
                      </p>
                    )}
                  </div>
                )}
              </>
            ) : (
              <div className="mt-3 space-y-2 text-sm text-slate-700">
                <p>
                  You selected the Old Tax Regime, where eligible self occupied home loan interest (capped at ₹2,00,000) and education loan interest (Section 129, formerly 80E) deductions remain claimable.
                </p>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs font-mono text-slate-800">
                  {taxMyth.hasSelfOccupiedHome && (
                    <p>
                      Est. Home Loan Yr-1 tax offset: <strong>~{formatINR(taxMyth.hypotheticalOldHomeTaxSaved)}/yr</strong> (on {formatINR(taxMyth.yearOneHomeInterest)} interest, ₹2L cap)
                    </p>
                  )}
                  {taxMyth.hasEduLoan && (
                    <p className="mt-1">
                      Est. Edu Loan Yr-1 Sec 129 offset: <strong>~{formatINR(taxMyth.hypotheticalOldEduTaxSaved)}/yr</strong> (no statutory interest cap)
                    </p>
                  )}
                </div>
                <p className="text-xs text-slate-500">
                  Still compare total annual tax payable under Old vs. New Regime before locking in, as lower slab rates in New Regime often beat deductions.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Asset-vs-Debt Post-Tax Traffic Cop Matrix */}
        {trafficMatrix.length > 0 && (
          <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
            <div className="border-b border-slate-200 px-5 py-3.5 sm:px-6">
              <h3 className="text-sm font-bold text-slate-900">
                Asset Yield vs. Highest Debt Cost (Post-Tax Traffic Cop)
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-left text-xs sm:text-sm">
                <thead>
                  <tr className="bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                    <th className="px-5 py-2.5">Your Asset</th>
                    <th className="px-5 py-2.5 text-right">Balance</th>
                    <th className="px-5 py-2.5 text-right">Pre-Tax Yield</th>
                    <th className="px-5 py-2.5 text-right">Post-Tax Yield</th>
                    <th className="px-5 py-2.5">vs. Highest Debt</th>
                    <th className="px-5 py-2.5 text-right">Signal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {trafficMatrix.map((row) => (
                    <tr key={row.id}>
                      <td className="px-5 py-3 font-semibold text-slate-900">{row.name}</td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-700">
                        {formatINR(row.amount)}
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-slate-600">
                        {row.preTaxRate.toFixed(2)}%
                      </td>
                      <td className="px-5 py-3 text-right font-mono font-bold tabular-nums text-emerald-700">
                        {row.postTaxRate.toFixed(2)}%
                      </td>
                      <td className="px-5 py-3 text-slate-700">
                        {row.vsDebtName} ({row.vsDebtRate.toFixed(2)}%)
                      </td>
                      <td className="px-5 py-3 text-right">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                            row.status === 'red'
                              ? 'bg-rose-100 text-rose-800'
                              : row.status === 'amber'
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {row.status === 'red' && <AlertTriangle className="h-3 w-3" />}
                          {row.status === 'red'
                            ? `-${row.spread.toFixed(1)}% Leak`
                            : row.status === 'amber'
                            ? `-${row.spread.toFixed(1)}% Gap`
                            : 'Healthy'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Ranked #1 to #4 Surplus Allocation Plan */}
        <div className="mt-6">
          <h3 className="mb-3 text-base font-bold text-slate-900">
            Ranked #1 to #4 Action Plan
          </h3>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {surplusPlan.map((step) => {
              const badgeStyles = {
                urgent: 'bg-rose-600 text-white',
                attention: 'bg-amber-500 text-white',
                active: 'bg-emerald-700 text-white',
                info: 'bg-blue-700 text-white',
                done: 'bg-emerald-100 text-emerald-800',
              };
              const cardBorder =
                step.status === 'urgent'
                  ? 'border-rose-200 bg-white'
                  : 'border-slate-200 bg-white';
              return (
                <div
                  key={step.rank}
                  className={`flex gap-3.5 rounded-2xl border p-4 shadow-xs sm:p-5 ${cardBorder}`}
                >
                  <div
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-extrabold ${
                      badgeStyles[step.status] || badgeStyles.active
                    }`}
                  >
                    #{step.rank}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="text-sm font-bold text-slate-900">
                        {step.titleEn}
                      </h4>
                      <span className="shrink-0 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
                        {step.impactLabel}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {step.detailEn}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </section>
  );
}
