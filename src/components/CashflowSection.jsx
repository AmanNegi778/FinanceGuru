import React from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  PieChart,
  Pie,
} from 'recharts';
import {
  Wallet,
  ReceiptIndianRupee,
  TrendingUp,
  TrendingDown,
  Scale,
} from 'lucide-react';
import { formatINR, formatCompactINR } from '../utils/financeEngine';

function CustomTooltip({ active, payload, totalIncome }) {
  if (!active || !payload || !payload.length) return null;
  const item = payload[0].payload;
  const pct = totalIncome > 0 ? ((item.value / totalIncome) * 100).toFixed(1) : '0.0';
  return (
    <div className="rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-xs shadow-lg">
      <p className="font-bold text-slate-900">{item.name}</p>
      <p className="mt-0.5 font-mono font-semibold text-emerald-700 tabular-nums">
        {formatINR(item.value)} ({pct}%)
      </p>
    </div>
  );
}

export default function CashflowSection({ snapshot }) {
  const isDeficit = snapshot.monthlySurplus < 0;

  return (
    <section
      id="step-cashflow"
      className="bg-transparent py-8 sm:py-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <div className="mb-2 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-slate-800">
            <span>Step 2</span>
            <span className="h-1 w-1 rounded-full bg-emerald-600" />
            <span>Cashflow & Debt Dashboard</span>
          </div>
          <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
            My Money Snapshot
          </h2>
          <p className="mt-1.5 max-w-2xl text-sm text-slate-600">
            One unified view of where every rupee goes each month, alongside your total active debt vs. liquid cash.
          </p>
        </div>

        {/* 4 Crisp KPI Cards */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {/* KPI 1: Take-Home */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Monthly Take-Home
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
                <Wallet className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {formatINR(snapshot.takeHomeIncome)}
            </p>
            <p className="mt-1 text-xs text-slate-500">Post-tax monthly inflow</p>
          </div>

          {/* KPI 2: Outflow */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Bills & EMIs
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-amber-100 text-amber-800">
                <ReceiptIndianRupee className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {formatINR(snapshot.totalOutflow)}
            </p>
            <p className="mt-1 text-xs text-slate-500 tabular-nums">
              EMIs alone: {formatINR(snapshot.totalLoanEmi)}/mo
            </p>
          </div>

          {/* KPI 3: Surplus (turns RED on deficit!) */}
          <div
            className={`rounded-2xl border p-5 ${
              isDeficit
                ? 'border-rose-300 bg-rose-50'
                : 'border-emerald-200 bg-emerald-50/70'
            }`}
          >
            <div className="flex items-center justify-between">
              <span
                className={`text-xs font-semibold uppercase tracking-wide ${
                  isDeficit ? 'text-rose-700' : 'text-emerald-800'
                }`}
              >
                {isDeficit ? 'Monthly Deficit!' : 'Monthly Surplus'}
              </span>
              <div
                className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                  isDeficit
                    ? 'bg-rose-600 text-white'
                    : 'bg-emerald-700 text-white'
                }`}
              >
                {isDeficit ? (
                  <TrendingDown className="h-4 w-4" />
                ) : (
                  <TrendingUp className="h-4 w-4" />
                )}
              </div>
            </div>
            <p
              className={`mt-3 text-2xl font-extrabold tracking-tight tabular-nums ${
                isDeficit ? 'text-rose-700' : 'text-emerald-900'
              }`}
            >
              {formatINR(snapshot.monthlySurplus)}
            </p>
            <p
              className={`mt-1 text-xs font-medium tabular-nums ${
                isDeficit ? 'text-rose-700' : 'text-emerald-800'
              }`}
            >
              {snapshot.surplusPercent.toFixed(1)}% of take-home income
            </p>
          </div>

          {/* KPI 4: Debt vs Liquid Cash */}
          <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Active Debt vs. Cash
              </span>
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-100 text-blue-800">
                <Scale className="h-4 w-4" />
              </div>
            </div>
            <p className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 tabular-nums">
              {formatCompactINR(snapshot.totalDebt)}
            </p>
            <p className="mt-1 text-xs text-slate-600 tabular-nums">
              vs. <span className="font-semibold text-emerald-700">{formatCompactINR(snapshot.totalLiquidCash)}</span> liquid cash/FD
            </p>
          </div>
        </div>

        {/* Charts Row */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-5">
          {/* Horizontal Bar Breakdown */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-3 sm:p-6">
            <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-base font-bold text-slate-900">
                Where Every Rupee Goes (Monthly)
              </h3>
              <span className="text-xs text-slate-500 tabular-nums">
                Total Income: {formatINR(snapshot.takeHomeIncome)}
              </span>
            </div>

            {snapshot.breakdown.length === 0 ? (
              <p className="py-12 text-center text-sm text-slate-500">
                Add income and expenses in Step 1 to visualize your cashflow.
              </p>
            ) : (
              <div className="h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={snapshot.breakdown}
                    layout="vertical"
                    margin={{ top: 4, right: 24, left: 10, bottom: 4 }}
                  >
                    <XAxis
                      type="number"
                      tickFormatter={(v) => `₹${Math.round(v / 1000)}K`}
                      tick={{ fontSize: 11, fill: '#a1a1aa' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      width={126}
                      tick={{ fontSize: 12, fill: '#e4e4e7', fontWeight: 500 }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip
                      content={<CustomTooltip totalIncome={snapshot.takeHomeIncome} />}
                      cursor={{ fill: 'rgba(255,255,255,0.06)' }}
                    />
                    <Bar dataKey="value" radius={[0, 8, 8, 0]} barSize={24}>
                      {snapshot.breakdown.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Donut Chart + Legend */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs lg:col-span-2 sm:p-6">
            <h3 className="mb-2 text-base font-bold text-slate-900">Share of Income</h3>
            <div className="h-48 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={snapshot.breakdown}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={80}
                    paddingAngle={2}
                  >
                    {snapshot.breakdown.map((entry) => (
                      <Cell key={entry.name} fill={entry.color} stroke="#0e0e11" strokeWidth={2} />
                    ))}
                  </Pie>
                  <Tooltip content={<CustomTooltip totalIncome={snapshot.takeHomeIncome} />} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-1.5 sm:grid-cols-2 lg:grid-cols-1">
              {snapshot.breakdown.map((item) => {
                const pct =
                  snapshot.takeHomeIncome > 0
                    ? ((item.value / snapshot.takeHomeIncome) * 100).toFixed(1)
                    : '0.0';
                return (
                  <div
                    key={item.name}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="flex items-center gap-2 text-slate-700">
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate">{item.name}</span>
                    </span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {formatINR(item.value)} <span className="text-slate-400">({pct}%)</span>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Unified All Loans & Cards Tracker Table */}
        <div className="mt-6 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 px-5 py-4 sm:px-6">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                All Loans & Credit Cards Tracker
              </h3>
              <p className="text-xs text-slate-500">
                Total remaining loan interest if paid normally:{' '}
                <strong className="text-slate-900 tabular-nums">
                  {formatINR(snapshot.totalLoanRemainingInterest)}
                </strong>
                {snapshot.annualInsurancePremium > 0 && (
                  <>
                    {' '}· Separate annual insurance:{' '}
                    <span className="font-semibold text-slate-700 tabular-nums">
                      {formatINR(snapshot.annualInsurancePremium)}/yr
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[680px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Liability</th>
                  <th className="px-5 py-3">Lender / Bank</th>
                  <th className="px-5 py-3">Interest Rate</th>
                  <th className="px-5 py-3 text-right">Monthly EMI / Min</th>
                  <th className="px-5 py-3 text-right">Remaining Balance</th>
                  <th className="px-5 py-3 text-right">Remaining Interest*</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {snapshot.allLiabilities.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-5 py-8 text-center text-sm text-slate-500">
                      Zero active loans or card balances! Debt-free household.
                    </td>
                  </tr>
                ) : (
                  snapshot.allLiabilities.map((row) => (
                    <tr
                      key={row.id}
                      className={row.isCard ? 'bg-rose-50/40' : 'hover:bg-slate-50/70'}
                    >
                      <td className="px-5 py-3.5 font-semibold text-slate-900">
                        <span className="flex items-center gap-2">
                          {row.name}
                          {row.isCard && (
                            <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700">
                              TRAP
                            </span>
                          )}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-600">{row.lender}</td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums ${
                            row.isCard
                              ? 'bg-rose-100 text-rose-800'
                              : row.annualRatePercent >= 10
                              ? 'bg-amber-100 text-amber-900'
                              : 'bg-slate-100 text-slate-800'
                          }`}
                        >
                          {row.rateLabel}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatINR(row.monthlyEmi)}
                        {row.isCard && (
                          <span className="ml-1 text-[10px] font-sans text-slate-400">
                            min
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-semibold text-slate-900 tabular-nums">
                        {formatINR(row.balance)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-mono font-bold text-rose-700 tabular-nums">
                        {formatINR(row.remainingInterest)}
                        {row.isCard && (
                          <span className="ml-1 text-[10px] font-sans font-normal text-rose-500">
                            /yr
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <p className="border-t border-slate-100 bg-slate-50/70 px-5 py-2.5 text-[11px] text-slate-500">
            *Loans show full remaining-tenure interest assuming zero rate change & zero extra prepayments. Credit card shows 1-year annualized interest + 18% GST on current revolving balance.
          </p>
        </div>
      </div>
    </section>
  );
}
