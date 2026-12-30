import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  SlidersHorizontal,
  TrendingDown,
  AlertCircle,
  Sparkles,
} from 'lucide-react';
import {
  simulateAmortization,
  formatINR,
  formatCompactINR,
  formatMonthsToYears,
} from '../utils/financeEngine';

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
      <p className="mb-1 font-bold text-slate-900">Year {label}</p>
      {payload.map((entry) => (
        <p
          key={entry.dataKey}
          className="flex items-center justify-between gap-4 font-mono font-semibold tabular-nums"
          style={{ color: entry.color }}
        >
          <span>{entry.name}:</span>
          <span>{formatINR(entry.value)}</span>
        </p>
      ))}
    </div>
  );
}

export default function PrepaymentSimulator({
  loans,
  selectedLoanId,
  setSelectedLoanId,
  extraMonthly,
  setExtraMonthly,
  annualLumpSum,
  setAnnualLumpSum,
  prepayMode,
  setPrepayMode,
}) {
  const selectedLoan =
    loans.find((l) => l.id === selectedLoanId) || loans[0] || null;

  const sims = useMemo(() => {
    if (!selectedLoan) return null;
    const standard = simulateAmortization(
      selectedLoan.principal,
      selectedLoan.annualRatePercent,
      selectedLoan.remainingTenureYears,
      { extraMonthly: 0, annualLumpSum: 0, mode: 'reduce-tenure' }
    );
    const tenureMode = simulateAmortization(
      selectedLoan.principal,
      selectedLoan.annualRatePercent,
      selectedLoan.remainingTenureYears,
      { extraMonthly, annualLumpSum, mode: 'reduce-tenure' }
    );
    const emiMode = simulateAmortization(
      selectedLoan.principal,
      selectedLoan.annualRatePercent,
      selectedLoan.remainingTenureYears,
      { extraMonthly, annualLumpSum, mode: 'reduce-emi' }
    );

    const active = prepayMode === 'reduce-emi' ? emiMode : tenureMode;

    // Build year-by-year aligned chart data
    const maxYear = Math.ceil(standard.years);
    const byYear = (schedule) => {
      const map = new Map();
      for (const pt of schedule) {
        const y = Math.round(pt.year);
        if (!map.has(y) || pt.balance === 0) map.set(y, pt.balance);
      }
      return map;
    };
    const stdMap = byYear(standard.yearlySchedule);
    const tenMap = byYear(tenureMode.yearlySchedule);
    const emiMap = byYear(emiMode.yearlySchedule);

    let lastStd = selectedLoan.principal;
    let lastActive = selectedLoan.principal;
    const chartData = [];
    for (let y = 0; y <= maxYear; y += 1) {
      if (stdMap.has(y)) lastStd = stdMap.get(y);
      const activeMap = prepayMode === 'reduce-emi' ? emiMap : tenMap;
      if (activeMap.has(y)) {
        lastActive = activeMap.get(y);
      } else if (y > Math.ceil(active.years)) {
        lastActive = 0;
      }
      chartData.push({
        year: y,
        standardBalance: lastStd,
        prepayBalance: lastActive,
      });
    }

    return {
      standard,
      tenureMode,
      emiMode,
      active,
      chartData,
      interestSaved: Math.max(0, standard.totalInterest - active.totalInterest),
      monthsSaved: Math.max(0, standard.months - active.months),
      tenureVsEmiBonus: Math.max(
        0,
        emiMode.totalInterest - tenureMode.totalInterest
      ),
    };
  }, [selectedLoan, extraMonthly, annualLumpSum, prepayMode]);

  return (
    <section
      id="step-prepay"
      className="bg-transparent py-8 sm:py-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-emerald-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-900">
            <span>Step 6</span>
            <span className="h-1 w-1 rounded-full bg-emerald-600" />
            <span>The Hidden Toggle</span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            Prepayment Leverage Simulator
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            Slide extra monthly principal and an optional annual bonus to compare Standard EMI vs. Prepayment, and see why “Reduce Tenure” saves far more than “Reduce EMI.”
          </p>
        </div>

        {!selectedLoan || !sims ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center text-sm text-slate-500">
            Add at least one loan in Step 1 to run the interactive prepayment simulator.
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Controls Panel */}
            <div className="space-y-5 rounded-2xl border border-slate-200 bg-slate-50 p-5 lg:col-span-4 sm:p-6">
              <div>
                <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Select Loan from Your Profile
                </label>
                <select
                  value={selectedLoan.id}
                  onChange={(e) => setSelectedLoanId(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm font-semibold text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-100"
                >
                  {loans.map((loan) => (
                    <option key={loan.id} value={loan.id}>
                      {loan.type} Loan ({formatCompactINR(loan.principal)} @{' '}
                      {Number(loan.annualRatePercent).toFixed(2)}%, {loan.remainingTenureYears} yrs)
                    </option>
                  ))}
                </select>
              </div>

              {/* Extra Monthly Principal Slider */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Extra Monthly Principal
                  </span>
                  <span className="rounded-lg bg-emerald-700 px-2.5 py-0.5 font-mono text-xs font-bold text-white tabular-nums">
                    {formatINR(extraMonthly)}/mo
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={50000}
                  step={1000}
                  value={extraMonthly}
                  onChange={(e) => setExtraMonthly(Number(e.target.value))}
                  className="rg-slider w-full"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                  <span>₹0</span>
                  <span>₹25K</span>
                  <span>₹50K/mo</span>
                </div>
              </div>

              {/* Optional Annual Lump-Sum Bonus */}
              <div>
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Annual Lump-Sum Bonus (Optional)
                  </span>
                  <span className="rounded-lg bg-slate-900 px-2.5 py-0.5 font-mono text-xs font-bold text-white tabular-nums">
                    {formatINR(annualLumpSum)}/yr
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={500000}
                  step={10000}
                  value={annualLumpSum}
                  onChange={(e) => setAnnualLumpSum(Number(e.target.value))}
                  className="rg-slider w-full"
                />
                <div className="mt-1 flex justify-between text-[11px] text-slate-400">
                  <span>₹0</span>
                  <span>₹2.5L</span>
                  <span>₹5L/yr</span>
                </div>
              </div>

              {/* Hidden Toggle: Reduce Tenure vs Reduce EMI */}
              <div className="border-t border-slate-200 pt-4">
                <span className="mb-2 flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-700">
                  <SlidersHorizontal className="h-3.5 w-3.5 text-emerald-700" />
                  The Hidden Bank Toggle
                </span>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPrepayMode('reduce-tenure')}
                    className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                      prepayMode === 'reduce-tenure'
                        ? 'border-emerald-700 bg-emerald-700 text-white shadow-sm'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="block text-xs font-bold">Reduce Tenure</span>
                    <span className="block text-[10px] opacity-85">Max ₹ saved ★</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrepayMode('reduce-emi')}
                    className={`rounded-xl border px-3 py-2.5 text-left transition cursor-pointer ${
                      prepayMode === 'reduce-emi'
                        ? 'border-amber-600 bg-amber-600 text-white shadow-sm'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="block text-xs font-bold">Reduce EMI</span>
                    <span className="block text-[10px] opacity-85">Lower monthly bill</span>
                  </button>
                </div>

                {sims.tenureVsEmiBonus > 0 && (
                  <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-950">
                    <span className="flex items-center gap-1 font-bold">
                      <Sparkles className="h-3.5 w-3.5 text-emerald-700" />
                      Why Tenure Wins:
                    </span>
                    <p className="mt-1 leading-relaxed">
                      Choosing <strong>Reduce Tenure</strong> saves{' '}
                      <strong className="font-mono tabular-nums text-emerald-800">
                        {formatINR(sims.tenureVsEmiBonus)} MORE
                      </strong>{' '}
                      in total interest than Reduce EMI with the exact same extra payments!
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Stats + Chart */}
            <div className="flex flex-col gap-5 lg:col-span-8">
              {/* 4 Live Summary Stat Cards */}
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Base EMI
                  </span>
                  <span className="mt-1 block font-mono text-lg font-extrabold text-slate-900 tabular-nums sm:text-xl">
                    {formatINR(sims.standard.baseEmi)}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    {prepayMode === 'reduce-emi' && (extraMonthly > 0 || annualLumpSum > 0)
                      ? `Drops to ~${formatINR(sims.active.endingEmi)}`
                      : `${selectedLoan.remainingTenureYears} yrs base`}
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Time Shaved Off
                  </span>
                  <span className="mt-1 block font-mono text-lg font-extrabold text-emerald-700 tabular-nums sm:text-xl">
                    {formatMonthsToYears(sims.monthsSaved)}
                  </span>
                  <span className="text-[11px] text-slate-500">
                    Done in {formatMonthsToYears(sims.active.months)}
                  </span>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <span className="block text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Interest (No Prepay)
                  </span>
                  <span className="mt-1 block font-mono text-lg font-extrabold text-slate-900 tabular-nums sm:text-xl">
                    {formatCompactINR(sims.standard.totalInterest)}
                  </span>
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {formatINR(sims.standard.totalInterest)}
                  </span>
                </div>

                <div className="rounded-2xl border border-emerald-300 bg-emerald-50 p-4">
                  <span className="block text-[11px] font-bold uppercase tracking-wide text-emerald-800">
                    Interest Saved
                  </span>
                  <span className="mt-1 flex items-center gap-1 font-mono text-lg font-extrabold text-emerald-900 tabular-nums sm:text-xl">
                    <TrendingDown className="h-4 w-4 shrink-0 text-emerald-700" />
                    {formatCompactINR(sims.interestSaved)}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-800 tabular-nums">
                    {formatINR(sims.interestSaved)}
                  </span>
                </div>
              </div>

              {/* Area Chart */}
              <div className="flex-1 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">
                    Remaining Principal Balance Over Time
                  </h3>
                  <div className="flex items-center gap-4 text-xs font-medium">
                    <span className="flex items-center gap-1.5 text-slate-600">
                      <span className="h-2.5 w-2.5 rounded-full bg-slate-400" />
                      Standard EMI Only
                    </span>
                    <span className="flex items-center gap-1.5 text-emerald-800">
                      <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" />
                      {prepayMode === 'reduce-tenure'
                        ? 'Prepay (Reduce Tenure)'
                        : 'Prepay (Reduce EMI)'}
                    </span>
                  </div>
                </div>

                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={sims.chartData}
                      margin={{ top: 8, right: 16, left: 4, bottom: 4 }}
                    >
                      <defs>
                        <linearGradient id="stdGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#94a3b8" stopOpacity={0.25} />
                          <stop offset="95%" stopColor="#94a3b8" stopOpacity={0.02} />
                        </linearGradient>
                        <linearGradient id="preGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#059669" stopOpacity={0.3} />
                          <stop offset="95%" stopColor="#059669" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="year"
                        tickFormatter={(v) => `Y${v}`}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis
                        tickFormatter={(v) => formatCompactINR(v).replace('₹', '')}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        width={56}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="standardBalance"
                        name="Standard EMI"
                        stroke="#64748b"
                        strokeWidth={2}
                        strokeDasharray="5 5"
                        fill="url(#stdGrad)"
                      />
                      <Area
                        type="monotone"
                        dataKey="prepayBalance"
                        name="With Prepayment"
                        stroke="#059669"
                        strokeWidth={3}
                        fill="url(#preGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Written Schedule Warning Banner */}
              <div className="flex items-start gap-3 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs leading-relaxed text-amber-950 sm:text-sm">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
                <div>
                  <strong>Always get the updated repayment schedule in writing.</strong>{' '}
                  Banks often default prepayments to reducing EMI unless instructed otherwise. Always demand a written confirmation choosing “Reduce Tenure” and an updated amortization schedule (ready to copy email below in Step 7).
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
